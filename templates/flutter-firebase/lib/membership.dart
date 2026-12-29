import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';

/// Accounts and roles. Spark has no backend, so roles live in
/// `memberships/{uid}` and firestore.rules is the authorization layer;
/// everything here is UX plus the write shapes the rules validate.
///
/// Joining is invite-only: sign-up alone grants nothing. The first
/// admin claims access once (setup/bootstrap + membership + audit in
/// one batch, before the URL is shared — SETUP.md); after that, admins
/// invite by email and the invitee joins with a verified email.
/// Revocation flips status to `revoked`: data survives, access does
/// not, and the person cannot re-join without an admin restoring them.
enum MemberRole {
  admin,
  member;

  static MemberRole parse(Object? value) =>
      value == 'admin' ? MemberRole.admin : MemberRole.member;

  String get label => this == MemberRole.admin ? 'Admin' : 'Member';
}

class Membership {
  const Membership({
    required this.uid,
    required this.email,
    required this.role,
    required this.status,
  });

  final String uid;
  final String email;
  final MemberRole role;

  /// `active` or `revoked`.
  final String status;

  bool get isAdmin => role == MemberRole.admin;
  bool get isActive => status == 'active';

  static Membership fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final data = doc.data() ?? const {};
    return Membership(
      uid: doc.id,
      email: data['email'] as String? ?? '',
      role: MemberRole.parse(data['role']),
      status: data['status'] as String? ?? 'revoked',
    );
  }
}

class Invite {
  const Invite({required this.email, required this.role, required this.status});

  final String email;
  final MemberRole role;

  /// `pending`, `accepted`, or `revoked`.
  final String status;

  static Invite fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final data = doc.data() ?? const {};
    return Invite(
      email: doc.id,
      role: MemberRole.parse(data['role']),
      status: data['status'] as String? ?? 'revoked',
    );
  }
}

class AuditEntry {
  const AuditEntry({
    required this.id,
    required this.actorUid,
    required this.action,
    required this.target,
    required this.createdAt,
  });

  final String id;
  final String actorUid;
  final String action;

  /// Uid for membership actions, email for invite actions.
  final String target;
  final DateTime? createdAt;

  String get label => switch (action) {
        'admin_claimed' => 'Admin claimed',
        'member_joined' => 'Member joined',
        'invite_created' => 'Invite sent',
        'invite_revoked' => 'Invite revoked',
        'role_changed' => 'Role changed',
        'member_revoked' => 'Access revoked',
        'member_reactivated' => 'Access restored',
        'data_exported' => 'Data exported',
        _ => action,
      };

  static AuditEntry fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final data = doc.data() ?? const {};
    return AuditEntry(
      id: doc.id,
      actorUid: data['actorUid'] as String? ?? '',
      action: data['action'] as String? ?? '',
      target: data['target'] as String? ?? '',
      createdAt: (data['createdAt'] as Timestamp?)?.toDate(),
    );
  }
}

/// Last-admin guard, client side: an admin never demotes or revokes
/// themselves. firestore.rules enforces the same rule, which is what
/// guarantees at least one admin remains — the actor stays admin.
bool canManageMember({required String actorUid, required String targetUid}) =>
    actorUid != targetUid;

class MembershipService {
  MembershipService([FirebaseFirestore? firestore])
      : _db = firestore ?? FirebaseFirestore.instance;

  final FirebaseFirestore _db;

  CollectionReference<Map<String, dynamic>> get _memberships =>
      _db.collection('memberships');
  CollectionReference<Map<String, dynamic>> get _invites =>
      _db.collection('invites');
  CollectionReference<Map<String, dynamic>> get _auditLogs =>
      _db.collection('auditLogs');
  DocumentReference<Map<String, dynamic>> get _bootstrap =>
      _db.collection('setup').doc('bootstrap');

  Stream<Membership?> watchOwn(String uid) =>
      _memberships.doc(uid).snapshots().map(
            (doc) => doc.exists ? Membership.fromDoc(doc) : null,
          );

  Future<bool> isClaimed() async => (await _bootstrap.get()).exists;

  Future<Invite?> inviteFor(String email) async {
    final doc = await _invites.doc(email.toLowerCase()).get();
    return doc.exists ? Invite.fromDoc(doc) : null;
  }

  Stream<List<Membership>> watchMembers({int limit = 200}) =>
      _memberships.limit(limit).snapshots().map(
            (snap) => snap.docs.map(Membership.fromDoc).toList()
              ..sort((a, b) => a.email.compareTo(b.email)),
          );

  Stream<List<Invite>> watchInvites({int limit = 200}) =>
      _invites.limit(limit).snapshots().map(
            (snap) => snap.docs.map(Invite.fromDoc).toList()
              ..sort((a, b) => a.email.compareTo(b.email)),
          );

  Stream<List<AuditEntry>> watchAudit({int limit = 50}) => _auditLogs
      .orderBy('createdAt', descending: true)
      .limit(limit)
      .snapshots()
      .map((snap) => snap.docs.map(AuditEntry.fromDoc).toList());

  /// Every admin action writes its audit entry in the same batch; the
  /// rules reject the change if the entry is missing or mismatched.
  DocumentReference<Map<String, dynamic>> _audit(
    WriteBatch batch, {
    required String actorUid,
    required String action,
    required String target,
  }) {
    final ref = _auditLogs.doc();
    batch.set(ref, {
      'actorUid': actorUid,
      'action': action,
      'target': target,
      'createdAt': FieldValue.serverTimestamp(),
    });
    return ref;
  }

  /// One-time first-admin claim. Fails in the rules once setup/bootstrap
  /// exists, so the window closes permanently after the first claim.
  Future<void> claimAdmin(User user) async {
    final batch = _db.batch();
    final audit = _audit(batch,
        actorUid: user.uid, action: 'admin_claimed', target: user.uid);
    batch.set(_bootstrap, {
      'claimedBy': user.uid,
      'claimedAt': FieldValue.serverTimestamp(),
    });
    batch.set(_memberships.doc(user.uid), {
      'role': 'admin',
      'status': 'active',
      'email': user.email,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
      'updatedBy': user.uid,
      'lastAuditId': audit.id,
    });
    await batch.commit();
  }

  /// Accept a pending invite. The rules require a verified email and
  /// take the role from the invite, not from the client.
  Future<void> join(User user, Invite invite) async {
    final batch = _db.batch();
    final audit = _audit(batch,
        actorUid: user.uid, action: 'member_joined', target: user.uid);
    batch.set(_memberships.doc(user.uid), {
      'role': invite.role.name,
      'status': 'active',
      'email': user.email,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
      'updatedBy': user.uid,
      'lastAuditId': audit.id,
    });
    batch.update(_invites.doc(invite.email), {
      'status': 'accepted',
      'updatedAt': FieldValue.serverTimestamp(),
      'lastAuditId': audit.id,
    });
    await batch.commit();
  }

  Future<void> inviteMember({
    required String actorUid,
    required String email,
    required MemberRole role,
  }) async {
    final normalized = email.trim().toLowerCase();
    final ref = _invites.doc(normalized);
    final existing = await ref.get();
    if (existing.exists && existing.data()?['status'] == 'accepted') {
      throw StateError('That person already joined.');
    }
    final batch = _db.batch();
    final audit = _audit(batch,
        actorUid: actorUid, action: 'invite_created', target: normalized);
    if (existing.exists) {
      batch.update(ref, {
        'role': role.name,
        'status': 'pending',
        'updatedAt': FieldValue.serverTimestamp(),
        'invitedBy': actorUid,
        'lastAuditId': audit.id,
      });
    } else {
      batch.set(ref, {
        'email': normalized,
        'role': role.name,
        'status': 'pending',
        'createdAt': FieldValue.serverTimestamp(),
        'updatedAt': FieldValue.serverTimestamp(),
        'invitedBy': actorUid,
        'lastAuditId': audit.id,
      });
    }
    await batch.commit();
  }

  Future<void> revokeInvite({
    required String actorUid,
    required String email,
  }) async {
    final batch = _db.batch();
    final audit = _audit(batch,
        actorUid: actorUid, action: 'invite_revoked', target: email);
    batch.update(_invites.doc(email), {
      'status': 'revoked',
      'updatedAt': FieldValue.serverTimestamp(),
      'invitedBy': actorUid,
      'lastAuditId': audit.id,
    });
    await batch.commit();
  }

  Future<void> setRole({
    required String actorUid,
    required Membership target,
    required MemberRole role,
  }) =>
      _updateMember(actorUid, target, 'role_changed', {'role': role.name});

  Future<void> setStatus({
    required String actorUid,
    required Membership target,
    required String status,
  }) =>
      _updateMember(
        actorUid,
        target,
        status == 'revoked' ? 'member_revoked' : 'member_reactivated',
        {'status': status},
      );

  Future<void> _updateMember(
    String actorUid,
    Membership target,
    String action,
    Map<String, Object> change,
  ) async {
    if (!canManageMember(actorUid: actorUid, targetUid: target.uid)) {
      throw StateError('You cannot change your own role or access.');
    }
    final batch = _db.batch();
    final audit =
        _audit(batch, actorUid: actorUid, action: action, target: target.uid);
    batch.update(_memberships.doc(target.uid), {
      ...change,
      'updatedAt': FieldValue.serverTimestamp(),
      'updatedBy': actorUid,
      'lastAuditId': audit.id,
    });
    await batch.commit();
  }

  /// Admin export: members, invites, audit log, and the admin's own
  /// notes as one JSON-ready map. Other members' notes are not
  /// readable by admins (rules), so they are not in the export; each
  /// member exports their own data from Profile. The export itself is
  /// audited before anything is read.
  Future<Map<String, Object?>> exportAdminData(String actorUid) async {
    final auditBatch = _db.batch();
    _audit(auditBatch,
        actorUid: actorUid, action: 'data_exported', target: actorUid);
    await auditBatch.commit();

    String? iso(Object? value) =>
        (value as Timestamp?)?.toDate().toUtc().toIso8601String();
    final members = await _memberships.get();
    final invites = await _invites.get();
    const auditLimit = 500;
    final audit = await _auditLogs
        .orderBy('createdAt', descending: true)
        .limit(auditLimit)
        .get();
    final notes = await _db
        .collection('users')
        .doc(actorUid)
        .collection('notes')
        .orderBy('createdAt', descending: true)
        .get();
    return {
      'exportedAt': DateTime.now().toUtc().toIso8601String(),
      'members': [
        for (final doc in members.docs)
          {
            'uid': doc.id,
            'email': doc.data()['email'],
            'role': doc.data()['role'],
            'status': doc.data()['status'],
            'createdAt': iso(doc.data()['createdAt']),
          },
      ],
      'invites': [
        for (final doc in invites.docs)
          {
            'email': doc.id,
            'role': doc.data()['role'],
            'status': doc.data()['status'],
            'createdAt': iso(doc.data()['createdAt']),
          },
      ],
      'auditLogs': [
        for (final doc in audit.docs)
          {
            'id': doc.id,
            'actorUid': doc.data()['actorUid'],
            'action': doc.data()['action'],
            'target': doc.data()['target'],
            'createdAt': iso(doc.data()['createdAt']),
          },
      ],
      'auditLogsTruncated': audit.docs.length >= auditLimit,
      'myNotes': [
        for (final doc in notes.docs)
          {
            'id': doc.id,
            'text': doc.data()['text'],
            'createdAt': iso(doc.data()['createdAt']),
          },
      ],
    };
  }
}
