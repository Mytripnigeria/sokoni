import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/session.dart';

/// Brand splash. Waits for the saved session to load, then goes to Home for a signed-in user or to sign-up for a guest.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  Timer? _timer;
  bool _minimumTimeElapsed = false;
  bool _left = false;

  @override
  void initState() {
    super.initState();
    _timer = Timer(const Duration(milliseconds: 1400), () {
      if (!mounted) return;
      setState(() => _minimumTimeElapsed = true);
      _leaveWhenReady();
    });
  }

  void _leaveWhenReady() {
    final session = context.read<SessionController>();
    if (_left || !_minimumTimeElapsed || !session.restored) return;
    _left = true;
    context.go(session.isSignedIn ? '/home' : '/auth');
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    context.watch<SessionController>();
    WidgetsBinding.instance.addPostFrameCallback((_) => _leaveWhenReady());

    return Scaffold(
      backgroundColor: SokoniColors.forest,
      body: SafeArea(
        child: Stack(
          children: [
            Center(
              child: Image.asset(
                'assets/images/sokoni_logo_light.png',
                width: 240,
                semanticLabel: 'Sokoni',
              ),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 56,
              child: Text(
                'Version 0.0.1',
                textAlign: TextAlign.center,
                style: SokoniText.small(color: const Color(0xFFA9AFA8)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
