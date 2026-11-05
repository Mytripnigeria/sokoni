import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../app/theme.dart';
import '../shared/widgets.dart';

/// Loads one value, then shows loading, error with retry, or the content. Use it for every screen that reads the API.
class AsyncView<T> extends StatefulWidget {
  const AsyncView({
    super.key,
    required this.load,
    required this.builder,
    this.empty,
    this.loading,
  });

  final Future<T> Function() load;
  final Widget Function(BuildContext context, T value, VoidCallback reload)
  builder;

  /// Shown instead of the builder when the loaded value is an empty list. Pass a test when empty means nothing to show.
  final WidgetBuilder? empty;

  /// Shown while loading. Defaults to a spinner. Screens with a known layout pass a skeleton here.
  final WidgetBuilder? loading;

  @override
  State<AsyncView<T>> createState() => _AsyncViewState<T>();
}

class _AsyncViewState<T> extends State<AsyncView<T>> {
  late Future<T> _future = widget.load();

  void _reload() => setState(() => _future = widget.load());

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<T>(
      future: _future,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return widget.loading?.call(context) ??
              const Center(
                child: CircularProgressIndicator(color: SokoniColors.moss),
              );
        }
        if (snapshot.hasError) {
          return ErrorState(
            message: errorMessage(snapshot.error),
            onRetry: _reload,
          );
        }
        final value = snapshot.requireData;
        if (value is List && value.isEmpty && widget.empty != null) {
          return widget.empty!(context);
        }
        return widget.builder(context, value, _reload);
      },
    );
  }
}

/// Plain text for an error. Shows the API's message when it has one.
String errorMessage(Object? error) {
  final text = error.toString();
  if (text.startsWith('Exception: ')) {
    return text.substring('Exception: '.length);
  }
  if (text.contains('SocketException') ||
      text.contains('Connection refused') ||
      text.contains('ClientException')) {
    return 'Cannot reach Sokoni right now. Check your connection and try again.';
  }
  return text;
}

class ErrorState extends StatelessWidget {
  const ErrorState({super.key, required this.message, this.onRetry});

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              LucideIcons.cloudOff,
              size: 40,
              color: SokoniColors.muted,
            ),
            const SizedBox(height: 14),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 15, height: 1.45),
            ),
            if (onRetry != null) ...[
              const SizedBox(height: 18),
              SizedBox(
                width: 160,
                child: GhostButton(label: 'Try again', onPressed: onRetry!),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
