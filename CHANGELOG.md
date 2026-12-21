# Changelog

## 0.20.0 (2026-12-21)

<!-- Release notes generated using configuration in .github/release.yml at main -->

## What's Changed
* feat(rooms): average more than one temperature sensor per room (#23) by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/124
* feat(panel): add a hive local dashboard card (#14) by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/123
* feat: weather-aware pre-heat, early stop and room insights (#121, #122) by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/126
* chore(deps): bump astro from 7.5.1 to 7.5.2 in /site in the site group by @dependabot[bot] in https://github.com/elliotwestlake/hive-local/pull/128
* deps: bump the frontend group in /frontend with 2 updates by @dependabot[bot] in https://github.com/elliotwestlake/hive-local/pull/129


**Full Changelog**: https://github.com/elliotwestlake/hive-local/compare/v0.19.0...v0.20.0

## 0.19.0 (2026-12-20)

<!-- Release notes generated using configuration in .github/release.yml at v0.19.0 -->

## What's Changed
* fix(rooms): away turned off mid-way no longer leaves rooms off (#109) by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/110
* docs(readme): thank contributors and issue reporters by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/111
* fix: use home assistant's native temperature api (#112) by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/113
* fix(zha): pick up hive thermostats found after start, and say how to check the red light fix (#115) by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/117
* feat(rooms): let rooms call for heat while the heating is on manual (#107) by @Russell-IO in https://github.com/elliotwestlake/hive-local/pull/108
* docs(readme): list russell-io once in the acknowledgements by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/119
* fix: stop home assistant's async_get_device deprecation warning (#114) by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/118
* refactor: lint with ruff, remove dead code and share repeated helpers by @elliotwestlake in https://github.com/elliotwestlake/hive-local/pull/116


**Full Changelog**: https://github.com/elliotwestlake/hive-local/compare/v0.18.0...v0.19.0

## [0.18.0](https://github.com/elliotwestlake/hive-local/compare/v0.17.2...v0.18.0) (2026-12-19)


### New

* **rooms:** sonoff trvzb valves in rooms, with schedules ([#62](https://github.com/elliotwestlake/hive-local/issues/62)) ([#101](https://github.com/elliotwestlake/hive-local/issues/101)) ([e93d691](https://github.com/elliotwestlake/hive-local/commit/e93d691f0117fc8d9bbb1ce588b79090d4a8362f))


### Dependencies

* bump the frontend group in /frontend with 2 updates ([#100](https://github.com/elliotwestlake/hive-local/issues/100)) ([10b6250](https://github.com/elliotwestlake/hive-local/commit/10b62505094d7f536c1296e26a4ec7db28bd1763))

## [0.17.2](https://github.com/elliotwestlake/hive-local/compare/v0.17.1...v0.17.2) (2026-12-17)


### Dependencies

* bump vite from 8.4.2 to 8.4.3 in /frontend in the frontend group ([#98](https://github.com/elliotwestlake/hive-local/issues/98)) ([c462465](https://github.com/elliotwestlake/hive-local/commit/c462465baf30182d113b4c76d40c69f1361ed34c))

## [0.17.1](https://github.com/elliotwestlake/hive-local/compare/v0.17.0...v0.17.1) (2026-12-16)


### Dependencies

* bump @playwright/test in /frontend in the frontend group ([#94](https://github.com/elliotwestlake/hive-local/issues/94)) ([4c9b33f](https://github.com/elliotwestlake/hive-local/commit/4c9b33fc7bdd1c94ffc5344b97ca23e8beea0be2))

## [0.17.0](https://github.com/elliotwestlake/hive-local/compare/v0.16.0...v0.17.0) (2026-12-14)


### New

* **panel:** settings sub-menus ([#91](https://github.com/elliotwestlake/hive-local/issues/91)) ([9d07a88](https://github.com/elliotwestlake/hive-local/commit/9d07a88d6eb77f87bede03cf572723326be57ebb))
* **rooms:** turn a room's valves down while a window's open ([#93](https://github.com/elliotwestlake/hive-local/issues/93)) ([40bf796](https://github.com/elliotwestlake/hive-local/commit/40bf7968aafec3738c08da15d2297df280e95d0e))

## [0.16.0](https://github.com/elliotwestlake/hive-local/compare/v0.15.1...v0.16.0) (2026-12-12)


### New

* **panel:** recommended schedule presets ([#88](https://github.com/elliotwestlake/hive-local/issues/88)) ([18681d2](https://github.com/elliotwestlake/hive-local/commit/18681d23ea712fd3d7f03915d76b3234abce7a13))


### Fixed

* **rooms:** keep valve clocks in sync on zha ([#87](https://github.com/elliotwestlake/hive-local/issues/87)) ([c6c72df](https://github.com/elliotwestlake/hive-local/commit/c6c72dfd2d7caa06089146f4a61a5c46fa4e1d14))


### Dependencies

* bump vite from 8.4.1 to 8.4.2 in /frontend in the frontend group ([#86](https://github.com/elliotwestlake/hive-local/issues/86)) ([8526fce](https://github.com/elliotwestlake/hive-local/commit/8526fce9ca61e13c0984f097f5f31ac1d5e65588))

## [0.15.1](https://github.com/elliotwestlake/hive-local/compare/v0.15.0...v0.15.1) (2026-12-10)


### Dependencies

* bump react and @types/react in /frontend ([#84](https://github.com/elliotwestlake/hive-local/issues/84)) ([5134fc9](https://github.com/elliotwestlake/hive-local/commit/5134fc96078618605db1f700ff7210eef2cb9776))
* bump the frontend group across 1 directory with 2 updates ([#75](https://github.com/elliotwestlake/hive-local/issues/75)) ([83fc382](https://github.com/elliotwestlake/hive-local/commit/83fc382b724970995df43cf734ef4a67c1e10976))
* bump typescript from 5.9.3 to 7.0.2 in /frontend ([#83](https://github.com/elliotwestlake/hive-local/issues/83)) ([64dc8ef](https://github.com/elliotwestlake/hive-local/commit/64dc8ef94fea23e3ab84d4a2ed81d17729e05d4f))

## [0.15.0](https://github.com/elliotwestlake/hive-local/compare/v0.14.0...v0.15.0) (2026-12-09)


### New

* **voice:** assist commands to boost, cancel, go back to the schedule and ask what's left ([#16](https://github.com/elliotwestlake/hive-local/issues/16)) ([#59](https://github.com/elliotwestlake/hive-local/issues/59)) ([7d92eca](https://github.com/elliotwestlake/hive-local/commit/7d92eca63cf3d6453f30f4c6cf660eb02dc2d256))

## [0.14.0](https://github.com/elliotwestlake/hive-local/compare/v0.13.0...v0.14.0) (2026-12-09)


### New

* **panel:** back to schedule on the heating, hot water and room pages ([#77](https://github.com/elliotwestlake/hive-local/issues/77)) ([883688e](https://github.com/elliotwestlake/hive-local/commit/883688e08fa069414e177be4194f9ba126061c73))


### Fixed

* **rooms:** turning the heating down ends rooms calling for heat ([#76](https://github.com/elliotwestlake/hive-local/issues/76)) ([926fe1c](https://github.com/elliotwestlake/hive-local/commit/926fe1cc70613cf1a5e4fe6bcbd61bceece47db1))

## [0.13.0](https://github.com/elliotwestlake/hive-local/compare/v0.12.0...v0.13.0) (2026-12-06)


### New

* **rooms:** a heating boost boosts the receiver's rooms too, and cancelling it ends them ([#57](https://github.com/elliotwestlake/hive-local/issues/57)) ([94f6011](https://github.com/elliotwestlake/hive-local/commit/94f6011669e195c0779fd00ceb4f7c28bad5a4f6))
* **schedule:** keep earlier versions and named profiles ([#7](https://github.com/elliotwestlake/hive-local/issues/7)) ([#53](https://github.com/elliotwestlake/hive-local/issues/53)) ([c519986](https://github.com/elliotwestlake/hive-local/commit/c5199866bd05744c131e17293abefd395be83cfc))

## [0.12.0](https://github.com/elliotwestlake/hive-local/compare/v0.11.2...v0.12.0) (2026-12-03)


### New

* **diagnostics:** per-device downloads and the rest of the state in diagnostics ([#12](https://github.com/elliotwestlake/hive-local/issues/12)) ([#54](https://github.com/elliotwestlake/hive-local/issues/54)) ([6989343](https://github.com/elliotwestlake/hive-local/commit/69893436392914814b34dfbdda6aff75fa479a3e))
* **rooms:** pre-heat rooms on their valves' schedule ([#55](https://github.com/elliotwestlake/hive-local/issues/55)) ([8668d28](https://github.com/elliotwestlake/hive-local/commit/8668d2875f4670fadbe5c1dfd153367a4b2c6bd1))

## [0.11.2](https://github.com/elliotwestlake/hive-local/compare/v0.11.1...v0.11.2) (2026-11-30)


### Fixed

* **schedule:** write hot water schedules as hive's 99 on / 0 off ([#48](https://github.com/elliotwestlake/hive-local/issues/48)) ([#49](https://github.com/elliotwestlake/hive-local/issues/49)) ([1a91a3d](https://github.com/elliotwestlake/hive-local/commit/1a91a3d447ec0821e99f67f7b900913b4f8faa73))

## [0.11.1](https://github.com/elliotwestlake/hive-local/compare/v0.11.0...v0.11.1) (2026-11-27)


### Fixed

* **rooms:** use the room sensor for calling for heat even when it's been quiet ([#46](https://github.com/elliotwestlake/hive-local/issues/46)) ([061b209](https://github.com/elliotwestlake/hive-local/commit/061b20944b3dc1f1f7d6a8ef4a91407b7e06178e))

## [0.11.0](https://github.com/elliotwestlake/hive-local/compare/v0.10.0...v0.11.0) (2026-11-26)


### New

* **panel:** a first-run walkthrough ([#42](https://github.com/elliotwestlake/hive-local/issues/42)) ([c99bb38](https://github.com/elliotwestlake/hive-local/commit/c99bb38caf5c89de275e9f922aa24f0742f5a36c))
* **repairs:** raise repairs issues for common problems ([#13](https://github.com/elliotwestlake/hive-local/issues/13)) ([#36](https://github.com/elliotwestlake/hive-local/issues/36)) ([6fbf3c7](https://github.com/elliotwestlake/hive-local/commit/6fbf3c7746e7b12f44a4972e12f8879655645a84))
* **rooms:** room sensor on the valves, rooms call for heat, valve schedules, room boost, room pages and entities ([#3](https://github.com/elliotwestlake/hive-local/issues/3), [#4](https://github.com/elliotwestlake/hive-local/issues/4), [#5](https://github.com/elliotwestlake/hive-local/issues/5)) ([#41](https://github.com/elliotwestlake/hive-local/issues/41)) ([2925e75](https://github.com/elliotwestlake/hive-local/commit/2925e7575ef464f850f008718d6e8894c73a3048))

## [0.10.0](https://github.com/elliotwestlake/hive-local/compare/v0.9.0...v0.10.0) (2026-11-24)


### New

* **holiday:** holiday mode ([#6](https://github.com/elliotwestlake/hive-local/issues/6)) ([#29](https://github.com/elliotwestlake/hive-local/issues/29)) ([1ea5084](https://github.com/elliotwestlake/hive-local/commit/1ea50845182fba8ab3c0df7add7705e08271829b))
* **stats:** estimated heating cost ([#11](https://github.com/elliotwestlake/hive-local/issues/11)) ([#28](https://github.com/elliotwestlake/hive-local/issues/28)) ([d92f476](https://github.com/elliotwestlake/hive-local/commit/d92f4762d8d4460dca6328d001d0cdf9a6a85a1b))


### Fixed

* **boost:** keep a boost started while ha was down ([#18](https://github.com/elliotwestlake/hive-local/issues/18)) ([#26](https://github.com/elliotwestlake/hive-local/issues/26)) ([adc5a93](https://github.com/elliotwestlake/hive-local/commit/adc5a93f97252c7a2a2925732009afa6a1e991fc))
* **preheat:** choosing schedule while pre-heating keeps the pre-heat ([d73c5f1](https://github.com/elliotwestlake/hive-local/commit/d73c5f17bf3c22416850a842160ab6a87cc14bfc))
* **preheat:** keep the learned warm-up rate across restarts ([d73c5f1](https://github.com/elliotwestlake/hive-local/commit/d73c5f17bf3c22416850a842160ab6a87cc14bfc))
* **preheat:** pre-heat again after going back to schedule ([#30](https://github.com/elliotwestlake/hive-local/issues/30)) ([d73c5f1](https://github.com/elliotwestlake/hive-local/commit/d73c5f17bf3c22416850a842160ab6a87cc14bfc))
* **preheat:** stop or retarget a running pre-heat when the schedule changes ([d73c5f1](https://github.com/elliotwestlake/hive-local/commit/d73c5f17bf3c22416850a842160ab6a87cc14bfc))

## Changelog

Releases from 0.10.0 on are written here by release-please from the commit messages. Notes for 0.4.0 to 0.9.0 are in [docs/releases](docs/releases).
