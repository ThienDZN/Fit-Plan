import type { BodyModel, Segment, SegmentName } from '../core/bodyMesh';
import { STR } from '../strings';

interface Props {
  body: BodyModel | null;
  label: string;
}

/** Đoạn thuộc thân giữa (không nhân đôi hai bên). */
const TRUNK: SegmentName[] = ['neck', 'shoulder', 'chest', 'waist', 'hip'];
/** Đoạn có hai bên, vẽ riêng từng bên. */
const LIMBS: { group: SegmentName[]; name: SegmentName }[] = [
  { group: ['upperArm', 'forearm'], name: 'upperArm' },
  { group: ['thigh', 'calf'], name: 'thigh' },
];

/**
 * Bản vẽ phẳng dùng khi máy không chạy được WebGL.
 *
 * Không vẽ từng khối rời (sẽ chồng lên nhau vì các đoạn cố ý nối
 * chồng), mà nội suy bán kính dọc chiều cao rồi dựng MỘT đường viền
 * liền cho thân, và một đường cho mỗi bên tay/chân.
 */
export default function BodyShapeFallback({ body, label }: Props) {
  const W = 220;
  const H = 420;

  if (!body || !body.ok) {
    return (
      <div className="holo-fallback">
        <p className="bodyshape-note">{STR.shape.empty}</p>
        <p className="bodyshape-hint">{label}</p>
      </div>
    );
  }

  const px = (v: number) => W / 2 + v * W * 1.32;
  const py = (y: number) => H - y * H * 0.97 - 6;

  /**
   * Bán kính tại độ cao y, nội suy giữa các đoạn. Trả về 0 nếu y nằm
   * ngoài khoảng của nhóm đoạn.
   */
  function radiusAt(segs: Segment[], y: number): number {
    // Các đoạn cố ý nối chồng lên nhau, nên tại một độ cao có thể có
    // hai đoạn cùng phủ. Lấy bán kính LỚN NHẤT để đường viền không bị
    // khấc ở chỗ chuyển đoạn (chỗ vai, chỗ hông).
    let best = 0;
    let gapA: Segment | null = null;
    let gapB: Segment | null = null;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const lo = s.y - (s.len / 2) * 1.12;
      const hi = s.y + (s.len / 2) * 1.12;
      if (y >= lo && y <= hi) best = Math.max(best, s.r);
      const next = segs[i + 1];
      if (next && y > hi) {
        const nlo = next.y - (next.len / 2) * 1.12;
        if (y < nlo) {
          gapA = s;
          gapB = next;
        }
      }
    }
    if (best > 0) return best;
    if (gapA && gapB) {
      const hi = gapA.y + (gapA.len / 2) * 1.12;
      const nlo = gapB.y - (gapB.len / 2) * 1.12;
      const t = nlo > hi ? (y - hi) / (nlo - hi) : 0;
      return gapA.r + (gapB.r - gapA.r) * t;
    }
    return 0;
  }

  /** Dựng đường bao kín cho một nhóm đoạn, tâm ở cx. */
  function silhouette(segs: Segment[], cx: number): string {
    const top = Math.max(...segs.map((s) => s.y + (s.len / 2) * 1.12));
    const bot = Math.min(...segs.map((s) => s.y - (s.len / 2) * 1.12));
    const N = 40;
    const right: string[] = [];
    const left: string[] = [];
    for (let i = 0; i <= N; i++) {
      const y = bot + ((top - bot) * i) / N;
      const r = radiusAt(segs, y);
      const half = r * W * 1.32;
      right.push(`${px(cx) + half} ${py(y)}`);
      left.push(`${px(cx) - half} ${py(y)}`);
    }
    // Đi lên bên phải, xuống bên trái.
    return `M ${right.join(' L ')} L ${left.reverse().join(' L ')} Z`;
  }

  const trunkSegs = TRUNK.map((n) => body.segments.find((s) => s.name === n)).filter(
    (s): s is Segment => !!s,
  );

  return (
    <div className="holo-fallback">
      <svg viewBox={`0 0 ${W} ${H}`} className="holo-svg" role="img" aria-label={`${STR.shape.title}. ${label}`}>
        <defs>
          <linearGradient id="holoStroke" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22e5ff" />
            <stop offset="60%" stopColor="#22e5ff" />
            <stop offset="100%" stopColor="#6c2bd9" />
          </linearGradient>
        </defs>

        {/* Bục đứng */}
        <ellipse cx={px(0)} cy={py(0) + 6} rx={W * 0.3} ry={7} fill="none" stroke="#22e5ff" strokeOpacity="0.35" />
        <ellipse
          cx={px(0)}
          cy={py(0) + 6}
          rx={W * 0.38}
          ry={9}
          fill="none"
          stroke="#6c2bd9"
          strokeOpacity="0.4"
          strokeDasharray="26 10"
        />

        {/* Thân: một đường viền liền */}
        {trunkSegs.length > 0 && (
          <path d={silhouette(trunkSegs, 0)} fill="rgba(34,229,255,0.06)" stroke="url(#holoStroke)" strokeWidth="1.5" />
        )}

        {/* Cổ nối đầu vào thân */}
        {(() => {
          const neck = body.segments.find((s) => s.name === 'neck');
          if (!neck) return null;
          return (
            <ellipse
              cx={px(0)}
              cy={py(0.926)}
              rx={neck.r * W * 1.32 * 1.25}
              ry={H * 0.058}
              fill="none"
              stroke="url(#holoStroke)"
              strokeWidth="1.5"
            />
          );
        })()}

        {/* Tay và chân: mỗi bên một đường viền */}
        {LIMBS.map(({ group }) => {
          const segs = group
            .map((n) => body.segments.find((s) => s.name === n))
            .filter((s): s is Segment => !!s);
          if (segs.length === 0) return null;
          const cx = segs[0].cx;
          return [1, -1].map((sign) => (
            <path
              key={`${group[0]}-${sign}`}
              d={silhouette(segs, cx * sign)}
              fill="rgba(108,43,217,0.08)"
              stroke="url(#holoStroke)"
              strokeWidth="1.3"
            />
          ));
        })}
      </svg>
      <p className="bodyshape-hint">{label}</p>
    </div>
  );
}
