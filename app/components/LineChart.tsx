// Tiny line chart drawn with plain Views (no chart library, so no rebuild needed).
// x = slot index (e.g. day 0..29), y = value 0..maxY. null values are gaps.
// A line segment is a thin View, rotated to join two dots.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

export interface Series {
  label: string;
  color: string;
  values: (number | null)[]; // one per slot
}

interface Props {
  series: Series[];
  slots: number;     // how many x positions (e.g. 30 days)
  maxY?: number;     // top of the y axis
  height?: number;
  xLabels?: [string, string]; // left / right labels under the chart
}

const DOT = 7;
const LINE = 2.5;

export default function LineChart({ series, slots, maxY = 10, height = 150, xLabels }: Props) {
  const [width, setWidth] = useState(0);

  // Pixel position of a point. Slight padding so dots at the edges aren't cut off.
  const px = (i: number) => DOT / 2 + (i / Math.max(slots - 1, 1)) * (width - DOT);
  const py = (v: number) => height - DOT / 2 - (v / maxY) * (height - DOT);

  return (
    <View>
      <View style={{ height }} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {/* Grid lines at 0, half and max */}
        {[0, maxY / 2, maxY].map(v => (
          <View key={v} style={[s.grid, { top: py(v) }]}>
            <Text style={s.gridLabel}>{v}</Text>
          </View>
        ))}

        {width > 0 && series.map(sr => {
          const points = sr.values
            .map((v, i) => (v == null ? null : { x: px(i), y: py(v) }))
            .filter((p): p is { x: number; y: number } => p !== null);

          return (
            <View key={sr.label} style={StyleSheet.absoluteFill} pointerEvents="none">
              {/* Lines join each point to the next one that has data */}
              {points.slice(1).map((b, k) => {
                const a = points[k];
                const len = Math.hypot(b.x - a.x, b.y - a.y);
                const angle = Math.atan2(b.y - a.y, b.x - a.x);
                return (
                  <View
                    key={`l${k}`}
                    style={{
                      position: 'absolute',
                      left: (a.x + b.x) / 2 - len / 2,
                      top: (a.y + b.y) / 2 - LINE / 2,
                      width: len,
                      height: LINE,
                      backgroundColor: sr.color,
                      transform: [{ rotate: `${angle}rad` }],
                    }}
                  />
                );
              })}
              {points.map((p, k) => (
                <View
                  key={`d${k}`}
                  style={[s.dot, { left: p.x - DOT / 2, top: p.y - DOT / 2, backgroundColor: sr.color }]}
                />
              ))}
            </View>
          );
        })}
      </View>

      {xLabels ? (
        <View style={s.xLabels}>
          <Text style={s.axisText}>{xLabels[0]}</Text>
          <Text style={s.axisText}>{xLabels[1]}</Text>
        </View>
      ) : null}

      <View style={s.legend}>
        {series.map(sr => (
          <View key={sr.label} style={s.legendItem}>
            <View style={[s.legendDot, { backgroundColor: sr.color }]} />
            <Text style={s.axisText}>{sr.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  grid: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#eceef8' },
  gridLabel: { position: 'absolute', right: 0, top: -14, fontSize: 9, color: '#bbb' },
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2 },
  xLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  axisText: { fontSize: 12, color: '#777' },
  legend: { flexDirection: 'row', marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginRight: 16 },
  legendDot: { width: 10, height: 10, borderRadius: 5, marginRight: 6 },
});
