import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../notes_page.dart';
import '../profile_page.dart';
import '../severino_footer.dart';

/// Responsive product shell: bottom navigation on narrow screens,
/// navigation rail on wide screens. Add domain destinations here.
class AppShell extends StatefulWidget {
  const AppShell({super.key, required this.user});

  final User user;

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final pages = [
      NotesPage(user: widget.user),
      ProfilePage(user: widget.user),
    ];
    final wide = MediaQuery.sizeOf(context).width >= 840;
    return Scaffold(
      appBar: AppBar(title: Text(_index == 0 ? 'My notes' : 'Profile')),
      body: Row(
        children: [
          if (wide)
            NavigationRail(
              selectedIndex: _index,
              onDestinationSelected: (value) => setState(() => _index = value),
              labelType: NavigationRailLabelType.all,
              destinations: const [
                NavigationRailDestination(
                  icon: Icon(Icons.notes_outlined),
                  selectedIcon: Icon(Icons.notes),
                  label: Text('Notes'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.person_outline),
                  selectedIcon: Icon(Icons.person),
                  label: Text('Profile'),
                ),
              ],
            ),
          Expanded(child: IndexedStack(index: _index, children: pages)),
        ],
      ),
      bottomNavigationBar: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (!wide)
            NavigationBar(
              selectedIndex: _index,
              onDestinationSelected: (value) => setState(() => _index = value),
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.notes_outlined),
                  selectedIcon: Icon(Icons.notes),
                  label: 'Notes',
                ),
                NavigationDestination(
                  icon: Icon(Icons.person_outline),
                  selectedIcon: Icon(Icons.person),
                  label: 'Profile',
                ),
              ],
            ),
          const SeverinoFooter(),
        ],
      ),
    );
  }
}
