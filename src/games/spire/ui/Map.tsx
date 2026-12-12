import { ActArt, NodeArt, ROOM_KINDS } from './SpireSceneArt';
import { useLayoutEffect, useRef, useState } from 'react';
import { BossBrief } from './BossBrief';
import { availableNodes, MAP_ROWS } from '../domain/map';
import type { MapNode, NodeKind, SpireCommand, SpireState } from '../domain/types';
import './map.css';
const canvasWidth = 492;
const x = (lane: number) => 45 + lane * 67;
const y = (row: number) => 65 + (MAP_ROWS - row) * 72;
const roomName = (kind: NodeKind) => (kind === 'event' ? 'unknown room' : kind);
export function RouteMap({
  run,
  dispatch,
  readOnly = false,
}: {
  run: SpireState;
  dispatch: (c: SpireCommand) => void;
  readOnly?: boolean;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState('');
  const [focus, setFocus] = useState('');
  const available = availableNodes(run);
  const reachable = new Set(available.map((node) => node.id));
  const nodesById = new Map(run.map.map((node) => [node.id, node]));
  const preview = available.find((node) => node.id === (hover || focus));
  const nextRooms = (node: MapNode) => {
    const names = [...new Set(node.next.map((id) => roomName(nodesById.get(id)!.kind)))];
    return names.length
      ? `Next floor · ${new Intl.ListFormat('en', { type: 'disjunction' }).format(names)}`
      : 'Act boss';
  };
  const floor = available[0]?.row ?? Math.max(0, run.row);
  useLayoutEffect(() => {
    const map = scroll.current;
    if (!map) return;
    const position = () => {
      map.scrollTop = y(floor) - map.clientHeight + 112;
      if (run.lane !== null)
        map.scrollLeft = (x(run.lane) * map.scrollWidth) / canvasWidth - map.clientWidth / 2;
      else map.scrollLeft = 0;
    };
    position();
    const resize = new ResizeObserver(position);
    resize.observe(map);
    return () => resize.disconnect();
  }, [floor, run.act, run.lane]);
  return (
    <section className="sts-map-panel">
      <div className="sts-map-layout">
        <div className="map-heading">
          <ActArt act={run.act} />
          <div>
            <h2>{readOnly ? 'Recorded route' : `Floor ${floor + 1}`}</h2>
            <p>
              {readOnly ? (
                'Highlighted rooms were available here.'
              ) : preview ? (
                <>
                  Lane {preview.lane + 1} · {roomName(preview.kind)}
                  <br />
                  {nextRooms(preview)}
                </>
              ) : (
                'Choose a marked room. Paths lead upward.'
              )}
              <span className="sts-map-pan-hint"> Scroll sideways to see every path.</span>
            </p>
          </div>
        </div>
        <BossBrief run={run} onMap />
        <div
          className="sts-map-scroll"
          ref={scroll}
          role="region"
          aria-label={`Act ${run.act} route map`}
          tabIndex={0}
        >
          <div className="sts-map-canvas">
            <svg viewBox={`0 0 ${canvasWidth} 1220`} preserveAspectRatio="none" aria-hidden="true">
              {run.map.flatMap((n) =>
                n.next.map((id) => {
                  const to = nodesById.get(id)!;
                  return (
                    <line
                      key={`${n.id}-${id}`}
                      data-from={n.id}
                      data-to={id}
                      x1={x(n.lane)}
                      y1={y(n.row)}
                      x2={x(to.lane)}
                      y2={y(to.row)}
                      className={
                        n.visited && to.visited ? 'traveled' : n.id === preview?.id ? 'preview' : ''
                      }
                    />
                  );
                }),
              )}
            </svg>
            {run.map.map((node) => (
              <button
                key={node.id}
                className={`sts-map-node ${node.kind} ${node.visited ? 'visited' : ''} ${reachable.has(node.id) ? 'reachable' : ''} ${preview?.next.includes(node.id) ? 'next' : ''} ${node.id === preview?.id ? 'preview' : ''}`}
                data-node-id={node.id}
                style={{ left: `${(x(node.lane) / canvasWidth) * 100}%`, top: y(node.row) }}
                disabled={readOnly || !reachable.has(node.id)}
                onPointerEnter={(event) => {
                  if (event.pointerType !== 'touch' && reachable.has(node.id) && !readOnly)
                    setHover(node.id);
                }}
                onPointerLeave={() => setHover('')}
                onFocus={(event) => {
                  if (!event.currentTarget.matches(':focus-visible')) return;
                  setHover('');
                  setFocus(node.id);
                }}
                onBlur={() => setFocus('')}
                onClick={() => dispatch({ type: 'chooseNode', id: node.id })}
                aria-label={`Floor ${node.row + 1} lane ${node.lane + 1} ${roomName(node.kind)}`}
                aria-description={reachable.has(node.id) ? nextRooms(node) : undefined}
                title={`${roomName(node.kind)} · floor ${node.row + 1}`}
              >
                <NodeArt kind={node.kind} />
                {node.visited && <small>✓</small>}
              </button>
            ))}
          </div>
        </div>
        <div className="sts-map-legend">
          {ROOM_KINDS.map((kind) => (
            <span key={kind}>
              <NodeArt kind={kind} /> {kind === 'event' ? 'unknown' : kind}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
