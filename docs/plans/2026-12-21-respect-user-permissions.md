# Respect Home Assistant user permissions (#130)

Goal: a user who may not control the heating in Home Assistant (the built-in `system-read-only` group) can see Hive Local but can't change anything through it: not through the panel, not through Hive Local's actions, not through voice. Admins and normal users keep everything they have today (decided 2026-12-21: no admin-only tier).

Verified against HA 2026.10.4 (the pinned test version):
- `READ_ONLY_POLICY = {entities: {all: {read: True}}}`; `ADMIN_POLICY` and `USER_POLICY` are `{entities: True}`; the owner gets `OwnerPermissions` (`auth/permissions/system_policies.py`, `auth/models.py`). HA's UI only creates users in these groups, so a user can control either every entity or none.
- Raising `homeassistant.exceptions.Unauthorized` in a websocket handler replies with error code `unauthorized` (`websocket_api/connection.py:294`).
- `async_register_command(hass, handler)` stores `handlers[handler._ws_command] = (handler, handler._ws_schema)`, where `_ws_command` is the command's name: the function passed is the one that runs (`websocket_api/__init__.py:48`).
- Entity services called with a user's context are permission-checked by core (`helpers/service.py:690-697`); `verify_domain_control(domain)` (`helpers/service.py:1024`) is core's guard for an integration's own actions.

## 1. One rule

`permissions.may_control(hass, user) -> bool` (new `custom_components/hive_local/permissions.py`): `user.permissions.access_all_entities(POLICY_CONTROL)`, or the user may control any entity of the `hive_local` platform (the same test as `verify_domain_control`). Admins and normal users pass; read-only users fail, also with no entities at all (fail closed).

Per-entity checks (only the receiver or room a command names) were considered and dropped: HA can't create a user with partial control, so they'd be a large table of entity lookups that changes no real outcome.

## 2. Websocket commands

`websocket/__init__.py`:
- `READS`: the 11 commands that only return state: `devices`, `subscribe`, `stats`, `settings`, `tidy`, `schedules`, `rooms/subscribe`, `rooms/candidates`, `rooms/valves`, `rooms/suggest`, `rooms/stats`.
- Every other command (28) is a write, and that includes the two schedule reads, `get` and `rooms/schedule/get`: they ask the devices (waking sleepy valves), hold the "reading" lock that makes others' saves return `busy`, and feed pre-heat, which can then start, stop or re-target a pre-heat.
- `guard(handler)` wraps every registered handler (sync, as `websocket_command` + `async_response` make it): for a command not in `READS`, unless `may_control`, `raise Unauthorized(context=connection.context(msg), permission=POLICY_CONTROL)` before the handler runs, so nothing reaches MQTT or ZHA and no service is called. Fail closed by construction: a new command is a write unless added to `READS`.
- `async_register` registers `guard(command)`.

## 3. Actions and voice

- `services.py`: every handler is wrapped in `checked()`, which awaits `permissions.async_check` (`Unauthorized` for a user who fails `may_control`, `UnknownUser` for a missing one; nothing for calls without a user, so automations and scripts run as before). Core's `verify_domain_control` was used first and replaced in code review: it refuses even admins before any Hive Local entity exists.
- `voice/intents.py`: the boost, cancel and schedule handlers call `_ensure_allowed`, which turns `async_check`'s refusal into `intent.IntentHandleError`, so Assist says it. The LLM tools (`llm.py`) go through the same intents.

## 4. The user's context on service calls

Where a websocket handler itself calls an HA service, pass `context=connection.context(msg)`: the switch / number calls in `websocket/receiver.py` (`preheat`, `demand`, `defaults`) and `rooms/identify` (`RoomManager.async_identify` gains a `context` argument for its `button.press`). Core then checks the entity and the logbook shows who did it.

Not done (accepted): the valve writes deep inside `RoomManager` (targets, modes, boosts) keep running as the system; the guard has already checked the user. Background jobs (pre-heat, rooms calling for heat, holidays, window holds) stay system actions.

## 5. Panel

- `hive_local/devices` adds `read_only: bool` (`not may_control`).
- `App` keeps it in a `ReadOnly` React context and puts a `read-only` class on the panel root. A read-only panel:
  - shows "View only: your account can't change the heating" under the header;
  - hides the Settings tab and never starts onboarding;
  - hides write controls (a `write` class, `.read-only .write { display: none }`): Overview quick actions and Boost buttons, the holiday line's End button, Schedule / Manual / Off, target − / +, Back to schedule, the boost and away sheets' actions, the pre-heat cards' controls, the room page's Control tab controls and Edit room, and Devices' Add a device;
  - the heating, hot water and room Schedule tabs show a note ("Schedules are read from the devices, which needs permission to change the heating") instead of the editor, so they send nothing; Versions and Profiles go with them.
- The dashboard card (#14) reads `read_only` from the same `hive_local/devices` reply and wraps its card in the `read-only` class, so its Boost is hidden too (found in the final review: the card does offer Boost).

## 6. Tests (red first)

`tests/e2e/test_permissions_e2e.py`, reusing `test_panel_contract_e2e.py`'s fixture (Z2M receiver with MQTT schedule replies, a Hive valve and a room) and `test_rooms_e2e.py`'s identify button; each client opened with its own token (`hass_ws_client(hass, token)`), replies matched by id:
- `READS` is hardcoded in the test, separately from the code, and checked equal to `websocket.READS`; the registered `hive_local/*` commands (from `hass.data["websocket_api"]`, asserted non-empty so the check can't pass vacuously) are checked equal to the test's message table, so a new command must be added to the test;
- read-only user: every read returns success and causes no MQTT publish and no service call; every write returns `unauthorized` with no MQTT publish and no service call;
- normal user and admin: every command in the table returns success (state-changing ones ordered so each has what it needs, `rooms/delete` and `tidy` last);
- `devices` returns `read_only` true for the read-only user only;
- `preheat` and `rooms/identify` reach their service call with the user's `context.user_id`;
- `hive_local.boost_heating` with a read-only user's context raises `Unauthorized`, and with no user runs; a voice intent with the read-only user's context is refused.

Panel: harness `?readonly=1` (with a holiday running), a `shoot.sh` scene, and a Playwright check that none of the write controls' labels are visible in it.

## 7. Docs and release

- Site docs (`the-hive-panel.md`): a short "View-only users" section.
- `CLAUDE.md`: the rule, `READS`, and that a new command is a write unless listed.
- Commit `fix(websocket): …`; release notes: read-only users now get a view-only panel and can't use Hive Local's actions or voice; nothing changes for admins and normal users (a hand-written policy giving control of only some entities, which HA's UI can't create, is treated as allowed when it controls any Hive Local entity).

## Adjudication (review round 1)

| Reviewer | Finding | Decision |
|---|---|---|
| Opus | Hive Local's actions (`services.py`) and voice intents aren't checked | Accepted: §3 |
| Opus, Codex, GLM | `get` / `rooms/schedule/get` have side effects (devices, lock, pre-heat) | Accepted: they're writes (§2); the read-only panel's Schedule tabs show a note |
| Opus | The test would take reads/writes from the code, so a misclassification passes | Accepted: `READS` hardcoded in the test (§6) |
| Opus, Codex | Hiding by class can miss controls | Accepted: the list in §5 plus a Playwright visibility check |
| Codex | Profiles save/delete, the holiday End button, Add a device still shown | Accepted: §5 |
| Codex, GLM | "no unauthorized" for admin/normal passes on broken commands | Accepted: they must return success (§6) |
| Codex | Fixture needs schedule replies, an identify button, per-user tokens | Accepted: §6 |
| GLM | `functools.wraps` copies a `_ws_command` holding the unguarded handler | Rejected: `_ws_command` is the command name; `async_register_command` stores the handler passed (`websocket_api/__init__.py:55-63`) |
| GLM | Service calls with a user context aren't permission-checked by core | Rejected: entity services check `call.context.user_id` (`helpers/service.py:690-697`) |
| GLM | `holiday/set`'s entity list misses the rooms' valves | Moot: per-entity lists dropped (§1) |
| DeepSeek, Inkling | Context on service calls is attribution only | Rejected: as GLM's, `helpers/service.py:690-697` |
| DeepSeek, Inkling | Reads aren't asserted side-effect free | Accepted: §6 asserts no publish / service call for reads |
| DeepSeek, Inkling | Entity-list branches, empty-list fallback and partial-permission users untested; `read_only` derived from receivers only | Moot: one rule, no entity lists (§1); `read_only` is `not may_control`, the same test as the guard |
| Inkling | `schedules/profile/*` target resolution | Moot: one rule (§1) |
| Inkling | "Nothing changes" overclaims for custom policies | Accepted: release note says how a partial policy is treated (§7) |
| Inkling | `hass.data["websocket_api"]` might be the wrong key, making the check vacuous | Checked: `websocket_api.DOMAIN` is the key `async_register_command` writes; the test also asserts it's non-empty (§6) |
