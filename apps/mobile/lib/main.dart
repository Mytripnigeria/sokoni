import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'app/router.dart';
import 'app/theme.dart';
import 'core/location.dart';
import 'core/session.dart';
import 'features/sell/sell_draft.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final session = SessionController()..restore();
  final location = LocationController()..restore();
  runApp(SokoniApp(session: session, location: location));
}

class SokoniApp extends StatelessWidget {
  const SokoniApp({super.key, required this.session, required this.location});

  final SessionController session;
  final LocationController location;

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: session),
        ChangeNotifierProvider(create: (_) => SellDraft()),
        ChangeNotifierProvider.value(value: location),
      ],
      child: MaterialApp.router(
        title: 'Sokoni',
        debugShowCheckedModeBanner: false,
        theme: buildSokoniTheme(),
        routerConfig: buildRouter(session),
      ),
    );
  }
}
