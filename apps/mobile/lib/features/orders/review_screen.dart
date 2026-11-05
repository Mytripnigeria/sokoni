import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';

/// Buyer rates the seller once the order is complete.
class ReviewScreen extends StatefulWidget {
  const ReviewScreen({super.key, required this.orderId});

  final String orderId;

  @override
  State<ReviewScreen> createState() => _ReviewScreenState();
}

class _ReviewScreenState extends State<ReviewScreen> {
  int _rating = 5;
  final _comment = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.api.reviewOrder(
        widget.orderId,
        rating: _rating,
        comment: _comment.text.trim().isEmpty ? null : _comment.text.trim(),
      );
      if (mounted) context.go('/deal/${widget.orderId}');
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
          children: [
            Row(
              children: [
                IconCircleButton(
                  icon: LucideIcons.arrowLeft,
                  semanticLabel: 'Back',
                  onTap: () => context.canPop()
                      ? context.pop()
                      : context.go('/deal/${widget.orderId}'),
                ),
                const SizedBox(width: 14),
                const PageTitle('Rate the seller', size: 24),
              ],
            ),
            const SizedBox(height: 26),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (var star = 1; star <= 5; star++)
                  IconButton(
                    iconSize: 40,
                    tooltip: '$star stars',
                    onPressed: () => setState(() => _rating = star),
                    icon: Icon(
                      star <= _rating ? LucideIcons.star : LucideIcons.star,
                      color: star <= _rating
                          ? SokoniColors.moss
                          : SokoniColors.outline,
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 18),
            SokoniTextField(
              controller: _comment,
              label: 'Comment (optional)',
              hint: 'How was the item and the seller?',
              maxLines: 4,
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: const TextStyle(color: SokoniColors.danger)),
            ],
            const SizedBox(height: 24),
            PrimaryButton(
              label: _busy ? 'Sending…' : 'Submit review',
              onPressed: _busy ? null : _submit,
            ),
          ],
        ),
      ),
    );
  }
}
