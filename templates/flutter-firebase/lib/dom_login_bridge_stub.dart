typedef DomLoginHandler = Future<String?> Function(
    String identifier, String password);

void installDomLoginBridge({required DomLoginHandler onLogin}) {}
void setDomLoginAlternativeHandler(void Function() handler) {}
void showDomLogin() {}
void hideDomLogin() {}
