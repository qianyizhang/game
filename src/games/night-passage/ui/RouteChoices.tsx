import { useId } from 'react';
import { ARENA, CHAMBERS_PER_REGION, REGIONS } from '../domain/content';
import { ENTRY_POINT, entryHealth, nextChamber, planChamber, waveSize } from '../domain/chambers';
import { MARKET_ITEMS, MARKET_PRICE, purchaseBlocker } from '../domain/market';
import type { Point, Room, StateView } from '../domain/types';
import { RewardArt } from './Artwork';
import './RouteChoices.css';

const position = ({ x, y }: Point) => ({
  left: `${(100 * x) / ARENA.width}%`,
  top: `${(100 * y) / ARENA.height}%`,
});
const footprint = (site: Point & { radius: number }) => ({
  ...position(site),
  width: `${(200 * site.radius) / ARENA.width}%`,
});

function TerrainPlan({ room }: { room: Room }) {
  return (
    <span
      className="np-terrain"
      aria-hidden="true"
      style={{ aspectRatio: `${ARENA.width} / ${ARENA.height}` }}
    >
      {room.hazards.map((site) => (
        <i className="np-plan-hazard" key={site.x + '-' + site.y} style={footprint(site)} />
      ))}
      {room.pillars.map((site) => (
        <i className="np-plan-pillar" key={site.x + '-' + site.y} style={footprint(site)} />
      ))}
      <i className="np-plan-entry" style={position(ENTRY_POINT)} />
    </span>
  );
}

const itemName = { heal: 'Healing', heart: 'Vitality', boon: 'Blessing' };
function MarketPreview({ view }: { view: StateView }) {
  const available = MARKET_ITEMS.some((item) => !purchaseBlocker(view, item));
  return (
    <span className="np-stop">
      <b>
        {view.gold} gold · {available ? 'Market prices' : 'No purchases available'}
      </b>
      {MARKET_ITEMS.map((item) => {
        const reason = purchaseBlocker(view, item);
        return (
          <span key={item} data-available={!reason}>
            {itemName[item]} · {MARKET_PRICE[item]}{' '}
            <b>
              {!reason
                ? 'Available'
                : item === 'heal' && view.player.hp === view.player.maxHp
                  ? 'Full HP'
                  : `Need ${MARKET_PRICE[item] - view.gold} more`}
            </b>
          </span>
        );
      })}
    </span>
  );
}

export function RouteChoices({
  view,
  travel,
}: {
  view: StateView;
  travel: (index: number) => void;
}) {
  const id = useId();
  const destination = nextChamber(view);
  const region = REGIONS[destination.region];
  const plans = view.routes.map((route) => planChamber(destination, route.reward, route.layout));
  const spring = view.room.reward === 'fountain';
  return (
    <>
      <p className="np-eyebrow">
        {region.name} · CHAMBER {destination.chamber + 1} OF {CHAMBERS_PER_REGION}
      </p>
      <h2 tabIndex={-1}>Choose your next chamber</h2>
      {spring ? (
        <p>
          After the spring · {Math.ceil(view.player.hp)} / {view.player.maxHp} HP
        </p>
      ) : (
        <p>{view.message}</p>
      )}
      <div className="np-plan-key">
        <b>Top view</b>
        <span>
          <i className="np-plan-entry" />
          Entry
        </span>
        {plans.some((plan) => plan.pillars.length > 0) && (
          <span>
            <i className="np-plan-pillar" />
            Cover
          </span>
        )}
        <span>
          <i className="np-plan-hazard" />
          {region.hazard}
        </span>
      </div>
      <div className="np-choices np-forks" data-count={plans.length}>
        {view.routes.map((route, index) => {
          const room = plans[index];
          const count = waveSize(destination.region, room);
          const after = entryHealth(view, room);
          const healing =
            after === view.player.hp
              ? 'Already at full health'
              : `+${Math.ceil(after) - Math.ceil(view.player.hp)} HP on entry`;
          const detail = room.boss
            ? 'Face the guardian after visiting the spring.'
            : route.reward === 'fountain'
              ? 'Skip combat and continue to the next fork.'
              : route.detail;
          const pressure = room.boss
            ? 'Guardian'
            : count
              ? `${room.waves} waves · ${count} foes each`
              : 'Safe passage';
          const info = `${id}-${index}`;
          return (
            <button
              key={index}
              onClick={() => travel(index)}
              className="np-route"
              data-reward={route.reward}
              aria-label={`${route.label} ${detail}`}
              aria-describedby={info}
            >
              <span className="np-route-heading">
                <RewardArt kind={route.reward} />
                <strong>{route.label}</strong>
              </span>
              <span className="np-route-preview" id={info}>
                <b className="np-route-pressure">{pressure}</b>
                {count > 0 ? (
                  <>
                    <TerrainPlan room={room} />
                    <span className="visually-hidden">
                      {room.pillars.length} cover pillars · {room.hazards.length} {region.hazard}
                    </span>
                  </>
                ) : route.reward === 'shop' ? (
                  <MarketPreview view={view} />
                ) : null}
                {(room.boss || route.reward === 'fountain') && (
                  <span className="np-recovery">
                    <b>{healing}</b>
                    {Math.ceil(after)} / {view.player.maxHp} HP
                  </span>
                )}
              </span>
              <span className="np-route-detail">{detail}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
