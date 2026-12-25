import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../admin_page.dart';
import '../membership.dart';
import '../notes_page.dart';
import '../profile_page.dart';
import '../severino_footer.dart';

/// Responsive product shell: bottom navigation on narrow screens,
/// navigation rail on wide screens. The Admin destination exists only
/// for admins; firestore.rules enforces admin actions server-side.
class AppShell extends StatefulWidget {
  const AppShell({super.key, required this.user, required this.membership});

  final User user;
  final Membership membership;

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final isAdmin = widget.membership.isAdmin;
    final destinations = <(String, IconData, IconData, Widget)>[
      (
        'Notes',
        Icons.notes_outlined,
        Icons.notes,
        NotesPage(user: widget.user),
      ),
      if (isAdmin)
        (
          'Admin',
          Icons.admin_panel_settings_outlined,
          Icons.admin_panel_settings,
          AdminPage(user: widget.user),
        ),
      (
        'Profile',
        Icons.person_outline,
        Icons.person,
        ProfilePage(user: widget.user, membership: widget.membership),
      ),
    ];
    final index = _index.clamp(0, destinations.length - 1);
    final wide = MediaQuery.sizeOf(context).width >= 840;
    return Scaffold(
      appBar: AppBar(
        title: Text(index == 0 ? 'My notes' : destinations[index].$1),
      ),
      body: Row(
        children: [
          if (wide)
            NavigationRail(
              selectedIndex: index,
              onDestinationSelected: (value) => setState(() => _index = value),
              labelType: NavigationRailLabelType.all,
              destinations: [
                for (final d in destinations)
                  NavigationRailDestination(
                    icon: Icon(d.$2),
                    selectedIcon: Icon(d.$3),
                    label: Text(d.$1),
                  ),
              ],
            ),
          Expanded(
            child: IndexedStack(
              index: index,
              children: [for (final d in destinations) d.$4],
            ),
          ),
        ],
      ),
      bottomNavigationBar: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (!wide)
            NavigationBar(
              selectedIndex: index,
              onDestinationSelected: (value) => setState(() => _index = value),
              destinations: [
                for (final d in destinations)
                  NavigationDestination(
                    icon: Icon(d.$2),
                    selectedIcon: Icon(d.$3),
                    label: d.$1,
                  ),
              ],
            ),
          const SeverinoFooter(),
        ],
      ),
    );
  }
}
