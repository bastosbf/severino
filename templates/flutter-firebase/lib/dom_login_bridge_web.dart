import 'dart:js_interop';
import 'dart:js_interop_unsafe';

typedef DomLoginHandler = Future<String?> Function(String identifier, String password);

JSObject? get _bridge {
  final value = globalContext.getProperty('__severinoDomLogin'.toJS);
  return value.isA<JSObject>() ? value as JSObject : null;
}

void _call(String method, [List<JSAny?> args = const []]) {
  _bridge?.callMethodVarArgs(method.toJS, args);
}

/// Registers auth with the real DOM login form in web/index.html, present
/// from first paint. Flutter Web canvas/semantics credential inputs are
/// created on focus and collapsed unfocused, so Safari/iOS password
/// managers fill only one field and not on first tap.
void installDomLoginBridge({required DomLoginHandler onLogin}) {
  _call('ready', [
    ((JSString identifier, JSString password) =>
            onLogin(identifier.toDart, password.toDart)
                .then((error) => error?.toJS)
                .toJS)
        .toJS,
  ]);
}

void setDomLoginAlternativeHandler(void Function() handler) =>
    _call('setAlternativeHandler', [(() => handler()).toJS]);

void showDomLogin() => _call('show');
void hideDomLogin() => _call('hide');
