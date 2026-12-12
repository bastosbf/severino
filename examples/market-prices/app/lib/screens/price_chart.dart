import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../services.dart';
import '../stats.dart';

/// Line chart of daily median prices: exactly one point per day.
/// Plain CustomPainter, no chart package needed for the MVP.
class PriceChart extends StatelessWidget {
  const PriceChart({super.key, required this.points});

  final List<DailyPrice> points;

  @override
  Widget build(BuildContext context) {
    if (points.isEmpty) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: Text('Ainda não há histórico de preço neste lugar. '
            'Registre o primeiro preço abaixo.'),
      );
    }
    final cents = points.map((p) => p.medianCents).toList();
    final minCents = cents.reduce(math.min);
    final maxCents = cents.reduce(math.max);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          height: 180,
          child: CustomPaint(
            painter: _PriceChartPainter(
              points: points,
              color: Theme.of(context).colorScheme.primary,
            ),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(points.first.dateKey),
            Text('mín ${formatCents(minCents)} · máx ${formatCents(maxCents)}'),
            Text(points.last.dateKey),
          ],
        ),
      ],
    );
  }
}

class _PriceChartPainter extends CustomPainter {
  _PriceChartPainter({required this.points, required this.color});

  final List<DailyPrice> points;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    const padding = 12.0;
    final cents = points.map((p) => p.medianCents).toList();
    var minCents = cents.reduce(math.min).toDouble();
    var maxCents = cents.reduce(math.max).toDouble();
    if (minCents == maxCents) {
      // Flat history: give the line vertical room instead of dividing by 0.
      minCents -= 50;
      maxCents += 50;
    }

    Offset pointAt(int index) {
      final x = points.length == 1
          ? size.width / 2
          : padding +
              (size.width - padding * 2) * index / (points.length - 1);
      final t = (points[index].medianCents - minCents) / (maxCents - minCents);
      final y = size.height - padding - t * (size.height - padding * 2);
      return Offset(x, y);
    }

    final axisPaint = Paint()
      ..color = color.withValues(alpha: 0.3)
      ..strokeWidth = 1;
    canvas.drawLine(Offset(padding, size.height - padding),
        Offset(size.width - padding, size.height - padding), axisPaint);

    final linePaint = Paint()
      ..color = color
      ..strokeWidth = 2
      ..style = PaintingStyle.stroke;
    final path = Path()..moveTo(pointAt(0).dx, pointAt(0).dy);
    for (var i = 1; i < points.length; i++) {
      path.lineTo(pointAt(i).dx, pointAt(i).dy);
    }
    canvas.drawPath(path, linePaint);

    final dotPaint = Paint()..color = color;
    for (var i = 0; i < points.length; i++) {
      canvas.drawCircle(pointAt(i), 3, dotPaint);
    }
  }

  @override
  bool shouldRepaint(_PriceChartPainter oldDelegate) =>
      oldDelegate.points != points || oldDelegate.color != color;
}
