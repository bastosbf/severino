/// CSV cell escaping that also neutralizes spreadsheet formula
/// injection: a cell starting with =, +, -, @, tab, or carriage
/// return is prefixed with a single quote so spreadsheet apps treat
/// it as text, never as a formula. Every CSV export goes through
/// [csvSafeCell] / [csvSafeRow] — the data-safety gate fails a CSV
/// built without them.
String csvSafeCell(Object? value) {
  var cell = '${value ?? ''}';
  if (cell.isNotEmpty && '=+-@\t\r'.contains(cell[0])) {
    cell = "'$cell";
  }
  if (cell.contains(',') || cell.contains('"') || cell.contains('\n')) {
    cell = '"${cell.replaceAll('"', '""')}"';
  }
  return cell;
}

String csvSafeRow(Iterable<Object?> values) =>
    values.map(csvSafeCell).join(',');
