/// The label every workaround carries, in the app, the Widgetbook, and the
/// docs (decision D32 in docs/requirements.md). A workaround is native HTML
/// embedded with `HtmlElementView` in a limitation entry, to fill on the web
/// a gap that Flutter has not closed yet. It is neither a good example nor a
/// bad one.
///
/// Plain Dart with no imports, so that the tools in `tool/` can use it too.
abstract final class Workaround {
  /// How the slug of every workaround starts.
  static const slugPrefix = 'workaround-';

  /// The label's first sentence. The docs check looks for it.
  static const firstSentence =
      'Workaround: a lesser option, web only, and not a good example.';

  /// The whole label.
  static const label =
      '$firstSentence It embeds native HTML with HtmlElementView, which '
      'Flutter does not document as a way to make an app accessible, because '
      'Flutter itself has not closed the gap yet.';

  /// The label where space is short, as in a list of examples.
  static const short = 'A lesser option, web only, not a good example';

  /// What is shown in the example's place on Android and iOS, where
  /// `HtmlElementView` throws.
  static const notOnThisPlatform =
      'This workaround runs on the web only, so there is nothing to try here: '
      'HtmlElementView does not work on Android or iOS.';
}
