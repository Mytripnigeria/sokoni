import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/session.dart';
import '../../data/models.dart';
import '../../shared/widgets.dart';

/// Shown after a boost payment. Polls the boost until the payment is confirmed, then shows the boosted state.
class BoostSuccessScreen extends StatefulWidget {
  const BoostSuccessScreen({
    super.key,
    required this.listingId,
    required this.boostId,
  });

  final String listingId;
  final String boostId;

  @override
  State<BoostSuccessScreen> createState() => _BoostSuccessScreenState();
}

class _BoostSuccessScreenState extends State<BoostSuccessScreen> {
  /// Three seconds between checks, for about two minutes. Flutterwave usually confirms within seconds.
  static const _interval = Duration(seconds: 3);
  static const _maxChecks = 40;

  BoostStatus? _status;
  String? _error;
  int _checks = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _check();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _check() async {
    final session = context.read<SessionController>();
    try {
      final status = await session.api.boostStatus(widget.boostId);
      if (!mounted) return;
      setState(() {
        _status = status;
        _error = null;
      });
      _checks += 1;
      if (status.isPending && _checks < _maxChecks) {
        _timer = Timer(_interval, _check);
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final status = _status;
    final paid = status?.isPaid ?? false;
    final failed = status != null && !status.isPending && !paid;
    final stillWaiting =
        status != null && status.isPending && _checks >= _maxChecks;

    final title = paid
        ? 'Your ad is boosted'
        : failed
        ? 'Payment did not go through'
        : 'Confirming your payment';
    final body = paid
        ? 'Your listing is shown first in its category for ${status!.days} days.'
        : failed
        ? 'Nothing was charged to your account. You can try the boost again.'
        : stillWaiting
        ? 'Flutterwave is taking longer than usual. Check My adverts in a few minutes.'
        : _error ?? 'This usually takes a few seconds.';

    return Scaffold(
      body: SafeArea(
        child: Stack(
          children: [
            Positioned(
              left: 0,
              right: 0,
              top: 60,
              child: Center(
                child: Container(
                  width: 230,
                  height: 230,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    color: Color(0xFFF0F9DC),
                    shape: BoxShape.circle,
                  ),
                  child: Container(
                    width: 170,
                    height: 170,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(
                      color: Color(0xFFE4F5B6),
                      shape: BoxShape.circle,
                    ),
                    child: Container(
                      width: 110,
                      height: 110,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: failed
                            ? SokoniColors.surface
                            : SokoniColors.lime,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        failed
                            ? LucideIcons.circleAlert
                            : paid
                            ? LucideIcons.zap
                            : LucideIcons.loader,
                        size: 46,
                        color: failed
                            ? SokoniColors.danger
                            : SokoniColors.forest,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Positioned(
              left: 24,
              right: 24,
              top: 370,
              child: Column(
                children: [
                  Text(
                    title,
                    textAlign: TextAlign.center,
                    style: SokoniText.title(size: 26),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    body,
                    textAlign: TextAlign.center,
                    style: SokoniText.body(
                      size: 14,
                      color: SokoniColors.body,
                    ).copyWith(height: 1.5),
                  ),
                ],
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              bottom: 40,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  GhostButton(
                    label: 'View listing',
                    onPressed: () => context.go('/listing/${widget.listingId}'),
                  ),
                  const SizedBox(height: 12),
                  PrimaryButton(
                    label: failed ? 'Try again' : 'Back to my adverts',
                    onPressed: () => failed
                        ? context.go('/boost/${widget.listingId}')
                        : context.go('/adverts'),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
