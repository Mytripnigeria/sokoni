import 'package:flutter/material.dart';

import '../app/theme.dart';

/// A pulsing placeholder block. Used while content loads so screens keep their layout.
class SkeletonBox extends StatefulWidget {
  const SkeletonBox({super.key, this.width, this.height, this.radius = 14});

  final double? width;
  final double? height;
  final double radius;

  @override
  State<SkeletonBox> createState() => _SkeletonBoxState();
}

class _SkeletonBoxState extends State<SkeletonBox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) => Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(
          color: Color.lerp(
            SokoniColors.photo,
            const Color(0xFFF1F2EE),
            _controller.value,
          ),
          borderRadius: BorderRadius.circular(widget.radius),
        ),
      ),
    );
  }
}

/// Placeholder for a row of listing cards.
class SkeletonCardRow extends StatelessWidget {
  const SkeletonCardRow({
    super.key,
    this.width = 165,
    this.height = 232,
    this.count = 3,
  });

  final double width;
  final double height;
  final int count;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: height,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        physics: const NeverScrollableScrollPhysics(),
        itemCount: count,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (_, _) => SizedBox(
          width: width,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SkeletonBox(width: width, height: 132, radius: 16),
              const SizedBox(height: 12),
              const SkeletonBox(width: 120, height: 14, radius: 6),
              const SizedBox(height: 8),
              const SkeletonBox(width: 80, height: 16, radius: 6),
            ],
          ),
        ),
      ),
    );
  }
}

/// Placeholder for a two-column grid of listings.
class SkeletonGrid extends StatelessWidget {
  const SkeletonGrid({super.key, this.count = 4});

  final int count;

  @override
  Widget build(BuildContext context) {
    return GridView.count(
      crossAxisCount: 2,
      mainAxisSpacing: 14,
      crossAxisSpacing: 14,
      childAspectRatio: 0.66,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      children: [
        for (var i = 0; i < count; i++)
          const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SkeletonBox(height: 128, radius: 16),
              SizedBox(height: 10),
              SkeletonBox(width: 110, height: 14, radius: 6),
              SizedBox(height: 8),
              SkeletonBox(width: 70, height: 16, radius: 6),
            ],
          ),
      ],
    );
  }
}
