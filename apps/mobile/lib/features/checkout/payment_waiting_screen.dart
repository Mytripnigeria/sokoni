import 'dart:async';

import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../shared/widgets.dart';

/// Waits for the payment to be confirmed. Confirmation comes from Flutterwave's webhook, never from this app,
/// so the screen polls the order until it moves on.
class PaymentWaitingScreen extends StatefulWidget {
  const PaymentWaitingScreen({
    super.key,
    required this.orderId,
    this.txRef,
    this.mock = false,
  });

  final String orderId;
  final String? txRef;

  /// True when the API runs in DEV_MOCKS mode. Shows a button that stands in for the payment page.
  final bool mock;

  @override
  State<PaymentWaitingScreen> createState() => _PaymentWaitingScreenState();
}

class _PaymentWaitingScreenState extends State<PaymentWaitingScreen> {
  Timer? _poll;
  String? _problem;
  bool _completingMock = false;

  @override
  void initState() {
    super.initState();
    _poll = Timer.periodic(const Duration(seconds: 3), (_) => _check());
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }

  Future<void> _check() async {
    try {
      final order = await context.api.order(widget.orderId);
      if (!mounted) return;
      if (order.status == 'PENDING_PAYMENT') return;
      _poll?.cancel();
      context.go('/deal/${widget.orderId}');
    } on ApiException catch (error) {
      if (mounted) setState(() => _problem = error.message);
    }
  }

  Future<void> _completeMock() async {
    final txRef = widget.txRef;
    if (txRef == null) return;
    setState(() {
      _completingMock = true;
      _problem = null;
    });
    try {
      await context.api.completeMockPayment(txRef);
      await _check();
    } on ApiException catch (error) {
      if (mounted) setState(() => _problem = error.message);
    } finally {
      if (mounted) setState(() => _completingMock = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(28, 24, 28, 28),
          child: Column(
            children: [
              Align(
                alignment: Alignment.centerLeft,
                child: IconCircleButton(
                  icon: LucideIcons.x,
                  semanticLabel: 'Close',
                  onTap: () => context.go('/account/orders'),
                ),
              ),
              const Spacer(),
              const SizedBox(
                width: 56,
                height: 56,
                child: CircularProgressIndicator(
                  strokeWidth: 4,
                  color: SokoniColors.moss,
                ),
              ),
              const SizedBox(height: 26),
              const Text(
                'Waiting for your payment',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 10),
              const Text(
                'Finish paying in the Flutterwave page. This screen moves on as soon as Sokoni receives confirmation.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 14,
                  height: 1.5,
                  color: SokoniColors.body,
                ),
              ),
              if (_problem != null) ...[
                const SizedBox(height: 16),
                Text(
                  _problem!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: SokoniColors.danger),
                ),
              ],
              const Spacer(),
              if (widget.mock && widget.txRef != null)
                PrimaryButton(
                  label: _completingMock
                      ? 'Confirming…'
                      : 'Simulate payment (dev)',
                  onPressed: _completingMock ? null : _completeMock,
                ),
              const SizedBox(height: 12),
              GhostButton(label: 'Check again', onPressed: _check),
            ],
          ),
        ),
      ),
    );
  }
}
