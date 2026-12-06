import 'dart:typed_data';

/// A black upload glyph, an arrow over a tray, on a transparent ground: a
/// 48 by 48 pixel PNG, shown at 24 logical pixels. A picture drawn for a
/// light page, as an exported icon often is. Written by a short script that
/// sets each pixel either opaque black or transparent, with no grey at the
/// edges (docs/evidence/probes/v03/glyph.py.txt).
final uploadPng = Uint8List.fromList(const [
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 48, //
  0, 0, 0, 48, 8, 6, 0, 0, 0, 87, 2, 249, 135, 0, 0, 0, 123, 73, 68, 65, 84, //
  120, 218, 237, 216, 57, 14, 192, 32, 20, 3, 81, 238, 127, 105, 167, 73, //
  27, 41, 10, 203, 103, 194, 88, 114, 239, 215, 32, 160, 53, 99, 204, 204, //
  228, 46, 122, 60, 18, 145, 135, 162, 199, 35, 16, 121, 89, 244, 248, 45, //
  17, 249, 88, 244, 248, 45, 16, 25, 84, 244, 248, 18, 68, 38, 21, 61, 126, //
  9, 34, 139, 138, 30, 63, 5, 145, 162, 162, 199, 151, 29, 177, 232, 203, //
  156, 0, 1, 2, 4, 8, 232, 254, 89, 232, 5, 12, 131, 11, 16, 80, 4, 216, //
  230, 87, 79, 128, 0, 1, 63, 5, 96, 158, 150, 2, 4, 8, 128, 3, 140, 57, 33, //
  23, 129, 6, 189, 95, 185, 213, 136, 78, 0, 0, 0, 0, 73, 69, 78, 68, 174, //
  66, 96, 130, //
]);
