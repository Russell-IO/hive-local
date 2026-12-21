import { Icon } from "./Icon";
import type { RoomInsights } from "./types";

const fmt = (v: number) => v.toFixed(1);

/**
 * Room insights (#122) under a room's history: whether it reaches its target, and how fast
 * it cools and warms compared with the other rooms. Nothing shows until something's learned.
 */
export function InsightsCard({ insights }: { insights: RoomInsights | null | undefined }) {
  if (!insights) return null;
  const { short, cooling, warming, cooling_compare: cc, warming_compare: wc } = insights;
  if (!short && cooling == null && warming == null) return null;

  let coolNote: string | null = null;
  if (cc) {
    if (insights.cools_fast)
      coolNote = `${cc.ratio >= 1.9 ? `About ${Math.round(cc.ratio)} times` : `${cc.ratio.toFixed(1)}×`} as fast as the ${cc.room}: worth checking for draughts or gaps.`;
    else if (cc.rank === "slowest") coolNote = "It holds its heat best of your rooms.";
    else coolNote = `The ${cc.room} cools ${fmt(cc.rate)}° an hour.`;
  }
  let warmNote: string | null = null;
  if (wc?.rank === "slowest") warmNote = "The slowest of your rooms to warm up.";
  else if (wc?.rank === "fastest") warmNote = "The quickest of your rooms to warm up.";

  return (
    <section className="insights">
      <div className="insights-head">
        <span className="device-icon"><Icon name="lightbulb-on-outline" /></span>
        <span className="target-label">Insights</span>
      </div>
      {short && (
        <div className="insight">
          <b className="warn">
            Hasn't reached {short.target}° on {short.days} of the last {short.of} days
          </b>
          <span className="muted small">
            After two hours of heating it stays about {fmt(short.shortfall)}° short. Check the radiator gets hot all over (bleed it if the top stays cold), and that the valve's pin isn't stuck.
          </span>
        </div>
      )}
      {cooling != null && (
        <div className="insight">
          <b>Cools {fmt(cooling)}° an hour</b>
          <span className="muted small">{coolNote ?? "With the boiler off."}</span>
        </div>
      )}
      {warming != null && (
        <div className="insight">
          <b>Warms {fmt(warming)}° an hour</b>
          <span className="muted small">{warmNote ?? "With its valves open and the boiler firing."}</span>
        </div>
      )}
    </section>
  );
}
