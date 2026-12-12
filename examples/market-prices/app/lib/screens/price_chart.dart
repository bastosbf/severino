import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../services.dart';
import '../stats.dart';
import '../theme.dart';
import '../widgets.dart';

/// Line chart of daily median prices: exactly one point per day.
/// Plain CustomPainter, no chart package needed for the MVP.
class PriceChart extends StatelessWidget {
  const PriceChart({super.key, required this.points});

  final List<DailyPrice> points;

  @override
  Widget build(BuildContext context) {
    if (points.isEmpty) {
      return const EmptyState(
        icon: Icons.show_chart,
        title: 'Sem histórico ainda',
        message: 'Ainda não há preços registrados neste lugar. '
            'Registre o primeiro abaixo e o gráfico nasce aqui.',
      );
    }
    final cents = points.map((p) => p.medianCents).toList();
    final minCents = cents.reduce(math.min);
    final maxCents = cents.reduce(math.max);
    final textTheme = Theme.of(context).textTheme;
    return Semantics(
      label: 'Gráfico do histórico de preços: de '
          '${formatDateKey(points.first.dateKey)} a '
          '${formatDateKey(points.last.dateKey)}, variando entre '
          '${formatCents(minCents)} e ${formatCents(maxCents)}.',
      child: ExcludeSemantics(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              height: 190,
              child: CustomPaint(
                painter: _PriceChartPainter(
                  points: points,
                  lineColor: BeerColors.amber,
                  fillColor: BeerColors.amberBright,
                  gridColor: BeerColors.outline,
                  labelColor: BeerColors.muted,
                ),
              ),
            ),
            const SizedBox(height: 10),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  formatDateKey(points.first.dateKey),
                  style: textTheme.bodySmall,
                ),
                Flexible(
                  child: Text(
                    'mín ${formatCents(minCents)} · '
                    'máx ${formatCents(maxCents)}',
                    textAlign: TextAlign.center,
                    style: textTheme.labelMedium,
                  ),
                ),
                Text(
                  formatDateKey(points.last.dateKey),
                  style: textTheme.bodySmall,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _PriceChartPainter extends CustomPainter {
  _PriceChartPainter({
    required this.points,
    required this.lineColor,
    required this.fillColor,
    required this.gridColor,
    required this.labelColor,
  });

  final List<DailyPrice> points;
  final Color lineColor;
  final Color fillColor;
  final Color gridColor;
  final Color labelColor;

  @override
  void paint(Canvas canvas, Size size) {
    // Room on the left for the min/max value labels.
    const left = 64.0;
    const right = 14.0;
    const top = 16.0;
    const bottom = 14.0;
    final cents = points.map((p) => p.medianCents).toList();
    final rawMin = cents.reduce(math.min);
    final rawMax = cents.reduce(math.max);
    var minCents = rawMin.toDouble();
    var maxCents = rawMax.toDouble();
    if (minCents == maxCents) {
      // Flat history: give the line vertical room instead of dividing by 0.
      minCents -= 50;
      maxCents += 50;
    } else {
      // A little headroom so the line never touches the card edge.
      final pad = (maxCents - minCents) * 0.12;
      minCents -= pad;
      maxCents += pad;
    }

    Offset pointAt(int index) {
      final x = points.length == 1
          ? left + (size.width - left - right) / 2
          : left +
              (size.width - left - right) * index / (points.length - 1);
      final t = (points[index].medianCents - minCents) / (maxCents - minCents);
      final y = size.height - bottom - t * (size.height - top - bottom);
      return Offset(x, y);
    }

    double yFor(double value) {
      final t = (value - minCents) / (maxCents - minCents);
      return size.height - bottom - t * (size.height - top - bottom);
    }

    // Horizontal gridlines at min / middle / max, with value labels.
    final gridPaint = Paint()
      ..color = gridColor.withValues(alpha: 0.65)
      ..strokeWidth = 1;
    for (final value in [rawMin, (rawMin + rawMax) ~/ 2, rawMax]) {
      final y = yFor(value.toDouble());
      canvas.drawLine(
          Offset(left, y), Offset(size.width - right, y), gridPaint);
      final label = TextPainter(
        text: TextSpan(
          text: formatCents(value),
          style: TextStyle(fontSize: 11, color: labelColor),
        ),
        textDirection: TextDirection.ltr,
      )..layout(maxWidth: left - 8);
      label.paint(
        canvas,
        Offset(left - 8 - label.width, y - label.height / 2),
      );
    }

    // Gradient fill under the line.
    final linePath = Path()..moveTo(pointAt(0).dx, pointAt(0).dy);
    for (var i = 1; i < points.length; i++) {
      linePath.lineTo(pointAt(i).dx, pointAt(i).dy);
    }
    final fillPath = Path.from(linePath)
      ..lineTo(pointAt(points.length - 1).dx, size.height - bottom)
      ..lineTo(pointAt(0).dx, size.height - bottom)
      ..close();
    final fillPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          fillColor.withValues(alpha: 0.35),
          fillColor.withValues(alpha: 0.02),
        ],
      ).createShader(Rect.fromLTWH(0, top, size.width, size.height - top));
    canvas.drawPath(fillPath, fillPaint);

    final linePaint = Paint()
      ..color = lineColor
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;
    canvas.drawPath(linePath, linePaint);

    // Dots with a white ring; the latest day is bigger.
    final dotPaint = Paint()..color = lineColor;
    final ringPaint = Paint()..color = Colors.white;
    for (var i = 0; i < points.length; i++) {
      final isLast = i == points.length - 1;
      canvas.drawCircle(pointAt(i), isLast ? 6 : 4.5, ringPaint);
      canvas.drawCircle(pointAt(i), isLast ? 4.5 : 3, dotPaint);
    }
  }

  @override
  bool shouldRepaint(_PriceChartPainter oldDelegate) =>
      oldDelegate.points != points ||
      oldDelegate.lineColor != lineColor ||
      oldDelegate.fillColor != fillColor ||
      oldDelegate.gridColor != gridColor ||
      oldDelegate.labelColor != labelColor;
}
