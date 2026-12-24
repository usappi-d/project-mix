// image-editor/js/core/i18n.js
(function (global) {
  'use strict';

  const PE = global.PhotoEditor;
  const { Events, Constants } = PE;
  const STORAGE_KEY = 'projectmix_image_prefs_v1';

  const JA_TO_EN = {
    // メニューバー・ヘッダー・ウェルカム
    'ファイル(F)': 'File', '編集(E)': 'Edit', 'イメージ(I)': 'Image', 'レイヤー(L)': 'Layers',
    '書式(T)': 'Type', '選択範囲(S)': 'Select', 'フィルター(T)': 'Filter', '3D [拡張]': '3D [Ext]',
    '表示(V)': 'View', 'ウィンドウ(W)': 'Window', 'ヘルプ(H)': 'Help',
    'UI言語を切り替え (JA / EN)': 'Switch UI Language (JA / EN)',
    '現在の合成画像を window.projectAssets へ登録': 'Register merged image to window.projectAssets',
    'アセット連携': 'Sync Asset', '拡張スロット: 待機': 'Ext Slot: Standby',
    'ネイティブ/AI拡張機能はプラグインスロット待機中': 'Native / AI extension slot on standby',
    '新規ドキュメントを作成するか、画像・プロジェクト (.pmix) をドラッグ＆ドロップしてください。': 'Create a new document or drag & drop an image / project (.pmix) file here.',
    '新規ドキュメントを作成するか、画像・プロジェクト (.pfproj) をドラッグ＆ドロップしてください。': 'Create a new document or drag & drop an image / project (.pmix) file here.',
    '新規作成 (Ctrl+N)': 'New (Ctrl+N)', '開く (Ctrl+O)': 'Open (Ctrl+O)',
    'ここに画像または .pmix をドロップして開く': 'Drop an image or .pmix file here to open',
    'ここに画像または .pfproj をドロップして開く': 'Drop an image or .pmix file here to open',
    'ダイアログ': 'Dialog', '閉じる': 'Close',

    // ファイルメニュー
    '新規...': 'New...',
    '開く (画像 / .pmix)...': 'Open (Image / .pmix)...',
    '開く (画像 / .pfproj)...': 'Open (Image / .pmix)...',
    'プロジェクトを保存 (.pmix)': 'Save Project (.pmix)',
    'プロジェクトを保存 (.pfproj)': 'Save Project (.pmix)',
    '書き出し形式 (Export As)...': 'Export As...', 'PNGとして書き出し': 'Export as PNG',
    'JPEGとして書き出し': 'Export as JPEG', 'WebPとして書き出し': 'Export as WebP',
    '共通アセットストアへ登録 (projectAssets)': 'Register to Shared Assets (projectAssets)',
    '全可視レイヤーを共通アセットへ出力': 'Export All Visible Layers to Assets',

    // 編集メニュー
    '取り消し': 'Undo', 'やり直し': 'Redo', 'フェード...': 'Fade...', 'フェード': 'Fade',
    '取り消し (Ctrl+Z)': 'Undo (Ctrl+Z)', 'やり直し (Ctrl+Shift+Z)': 'Redo (Ctrl+Shift+Z)',
    'カット': 'Cut', 'コピー': 'Copy', '結合部分をコピー': 'Copy Merged', 'ペースト': 'Paste',
    '特殊ペースト': 'Paste Special', '同じ位置にペースト': 'Paste in Place', '選択範囲内へペースト': 'Paste Into',
    '消去': 'Clear', '塗りつぶし...': 'Fill...', '境界線を描く...': 'Stroke...', '境界線を描く': 'Stroke',
    '内容:': 'Contents:', 'カスタムカラー': 'Color...', '50%グレー': '50% Gray', '透明部分の保護': 'Preserve Transparency',
    '位置:': 'Location:', '内側': 'Inside', '中央': 'Center', '外側': 'Outside',
    '描画色で塗りつぶし': 'Fill with Foreground', '背景色で塗りつぶし': 'Fill with Background',
    '自由変形': 'Free Transform', '自由変形 (Ctrl+T)': 'Free Transform (Ctrl+T)',
    '変形 (レイヤー単体)': 'Transform Layer', '環境設定...': 'Preferences...',
    '180°回転': 'Rotate 180°', '90° (時計回り)': 'Rotate 90° CW', '90° (反時計回り)': 'Rotate 90° CCW',
    '水平方向に反転': 'Flip Horizontal', '垂直方向に反転': 'Flip Vertical',

    // イメージメニュー
    'モード': 'Mode', '色調補正': 'Adjustments',
    'RGBカラー (8bit)': 'RGB Color (8-bit)', 'CMYKカラー [拡張]': 'CMYK Color [Ext]', '16bit / 32bit [拡張]': '16-bit / 32-bit [Ext]',
    '画像解像度...': 'Image Size...',
    'キャンバスサイズ...': 'Canvas Size...', 'カンバスサイズ...': 'Canvas Size...',
    'キャンバスサイズ': 'Canvas Size', 'カンバスサイズ': 'Canvas Size',
    '画像の回転': 'Image Rotation',
    'キャンバスを水平に反転': 'Flip Canvas Horizontal', 'カンバスを水平に反転': 'Flip Canvas Horizontal',
    'キャンバスを垂直に反転': 'Flip Canvas Vertical', 'カンバスを垂直に反転': 'Flip Canvas Vertical',
    '切り抜き (選択範囲)': 'Crop (Selection)', 'トリミング...': 'Trim...', 'トリミング': 'Trim',
    '基準カラー:': 'Based On:', '透明ピクセル': 'Transparent Pixels',
    '左上ピクセルカラー': 'Top Left Pixel Color', '右下ピクセルカラー': 'Bottom Right Pixel Color',
    '複製...': 'Duplicate...', '画像を適用...': 'Apply Image...', '画像を適用': 'Apply Image',
    'ソース:': 'Source:', '結合されたレイヤー': 'Merged', '反転': 'Invert',

    // レイヤーメニュー
    '新規レイヤー': 'New Layer', '背景からレイヤーへ': 'Layer from Background',
    '新規調整レイヤー (非破壊)': 'New Adjustment Layer',
    '選択範囲をコピーしたレイヤー': 'Layer via Copy', '選択範囲をカットしたレイヤー': 'Layer via Cut',
    'レイヤーを複製': 'Duplicate Layer', 'レイヤーを削除': 'Delete Layer', '非表示レイヤーを削除': 'Delete Hidden Layers',
    'レイヤーカラー': 'Layer Color', 'オレンジ': 'Orange', 'バイオレット': 'Violet', 'グレー': 'Gray',
    'レイヤースタイル': 'Layer Style', 'レイヤーマスク': 'Layer Mask',
    'クリッピングマスクを作成': 'Create Clipping Mask', 'クリッピングマスクを解除': 'Release Clipping Mask',
    'レイヤーをキャンバスに合わせる [GIMP]': 'Layer to Image Size [GIMP]',
    'グループ化': 'Group Layers', '下のレイヤーと結合': 'Merge Down', '表示レイヤーを結合': 'Merge Visible', '画像を統合': 'Flatten Image',
    'スタイルをコピー': 'Copy Layer Style', 'スタイルをペースト': 'Paste Layer Style', 'スタイルをクリア': 'Clear Layer Style',
    'すべてを表示': 'Reveal All', 'すべてを隠す': 'Hide All', '選択範囲から作成': 'Reveal Selection',
    'マスクを反転': 'Invert Mask', 'マスクを有効/無効': 'Enable / Disable Mask', 'マスクを適用': 'Apply Layer Mask', 'マスクを削除': 'Delete Layer Mask',

    // 書式・選択範囲メニュー
    '文字ツールを選択': 'Select Type Tool', '選択中テキストを編集...': 'Edit Selected Text...',
    'すべてを選択': 'Select All', '選択を解除': 'Deselect', '選択を解除 (Ctrl+D)': 'Deselect (Ctrl+D)',
    '再選択': 'Reselect', '選択範囲を反転': 'Inverse', '選択範囲を調整 (ぼかし等)...': 'Refine Selection...',
    '選択範囲を調整': 'Refine Selection', '境界をぼかす (px):': 'Feather (px):', '出力先:': 'Output To:',
    '選択範囲を更新': 'Update Selection', '選択中レイヤーのマスクにする': 'Create Layer Mask on Active Layer',

    // フィルターカテゴリ・フィルター名
    '前回のフィルター': 'Last Filter',
    'ワークスペース / AI [拡張]': 'Workspace / AI [Ext]',
    'ぼかし': 'Blur', '変形': 'Distort', 'ノイズ': 'Noise', 'ピクセレート': 'Pixelate',
    'シャープ': 'Sharpen', '描画': 'Render', '表現手法': 'Stylize', 'その他': 'Other',
    'ニューラルフィルター...': 'Neural Filters...', 'フィルターギャラリー...': 'Filter Gallery...',
    '広角補正...': 'Adaptive Wide Angle...', 'Camera Raw フィルター...': 'Camera Raw Filter...',
    'レンズ補正...': 'Lens Correction...', 'ゆがみ...': 'Liquify...',
    '平均': 'Average', 'ぼかし (強)': 'Blur More', 'ボックス...': 'Box Blur...',
    'ぼかし (ガウス)...': 'Gaussian Blur...', 'ぼかし (移動)...': 'Motion Blur...',
    'ぼかし (放射状)...': 'Radial Blur...', 'ぼかし (表面)...': 'Surface Blur...',
    'ぼかしギャラリー...': 'Blur Gallery...',
    'つまむ...': 'Pinch...', '渦巻き...': 'Twirl...', '球面...': 'Spherize...',
    '波紋...': 'Ripple...', 'ジグザグ...': 'ZigZag...', '極座標...': 'Polar Coordinates...',
    'ノイズを加える...': 'Add Noise...', '明るさの中間値...': 'Median...', 'ダスト＆スクラッチ...': 'Dust & Scratches...',
    'モザイク...': 'Mosaic...', '点描...': 'Pointillize...', 'クリスタライズ...': 'Crystallize...', 'カラーハーフトーン...': 'Color Halftone...',
    'シャープ (強)': 'Sharpen More', '輪郭のみシャープ': 'Sharpen Edges', 'アンシャープマスク...': 'Unsharp Mask...',
    '雲模様': 'Clouds', '雲模様 2': 'Difference Clouds', 'ファイバー...': 'Fibers...', '逆光...': 'Lens Flare...',
    '炎 / フレーム / ツリー...': 'Flame / Frame / Tree...',
    'エンボス...': 'Emboss...', '輪郭のトレース...': 'Trace Contour...', 'ソラリゼーション': 'Solarize',
    'ハイパス...': 'High Pass...', '明るさの最大値...': 'Maximum...', '明るさの最小値...': 'Minimum...', 'スクロール...': 'Offset...',

    // フィルターパラメータ
    '半径': 'Radius', '角度': 'Angle', '距離': 'Distance', '量': 'Amount', '方法': 'Method',
    'スピン': 'Spin', 'ズーム': 'Zoom', 'しきい値': 'Threshold', 'モード': 'Mode',
    '水平方向のみ': 'Horizontal Only', '垂直方向のみ': 'Vertical Only',
    'サイズ': 'Size', '小': 'Small', '中': 'Medium', '大': 'Large', '折り返し': 'Wrap / Ridges',
    '変換方法': 'Conversion', '直交座標を極座標に': 'Rectangular to Polar', '極座標を直交座標に': 'Polar to Rectangular',
    '分布方法': 'Distribution', '均等': 'Uniform', 'ガウス分布': 'Gaussian', 'グレースケールノイズ': 'Monochromatic',
    'セルの大きさ': 'Cell Size', '最大半径': 'Max Radius', '変化': 'Variance', '強さ': 'Strength',
    '明るさ': 'Brightness', '中心 X': 'Center X', '中心 Y': 'Center Y', 'エッジ感度': 'Edge Sensitivity',
    '水平方向': 'Horizontal', '垂直方向': 'Vertical', '未定義領域': 'Undefined Areas',
    '端のピクセルを反復': 'Repeat Edge Pixels', '背景色で塗りつぶし': 'Background Color',

    // 3D・表示・ウィンドウ・ヘルプ
    '3D/動画タイムライン統合ブリッジ': '3D / Video Timeline Bridge',
    'ズームイン': 'Zoom In', 'ズームアウト': 'Zoom Out', '画面サイズに合わせる': 'Fit on Screen',
    '画面サイズに合わせる (Ctrl+0)': 'Fit on Screen (Ctrl+0)', '100%表示': 'Actual Pixels (100%)',
    '100%表示 (Ctrl+1)': 'Actual Pixels (100%) (Ctrl+1)', '画面全体を埋める': 'Fill Screen',
    '表示を左右反転 [Krita]': 'Mirror View [Krita]', '表示を左右反転 [Krita: ON]': 'Mirror View [Krita: ON]',
    '表示を左右反転してデッサン確認 (非破壊)': 'Mirror viewport horizontally (non-destructive)',
    '回転をリセット': 'Reset Rotation', '回転を0°に戻す': 'Reset rotation to 0°',
    'スクリーンモード切替': 'Toggle Fullscreen Mode',
    '定規 [ON]': 'Rulers [ON]', '定規 [OFF]': 'Rulers [OFF]', 'スナップ [ON]': 'Snap [ON]', 'スナップ [OFF]': 'Snap [OFF]',
    'ガイド': 'Guides', 'ガイドを表示 [ON]': 'Show Guides [ON]', 'ガイドを表示 [OFF]': 'Show Guides [OFF]',
    '新規ガイド...': 'New Guide...', '新規ガイド': 'New Guide',
    'ガイドをロック [ON]': 'Lock Guides [ON]', 'ガイドをロック [OFF]': 'Lock Guides [OFF]', 'ガイドを消去': 'Clear Guides',
    'エクストラを表示 [ON]': 'Show Extras [ON]', 'エクストラを表示 [OFF]': 'Show Extras [OFF]',
    'グリッドを表示 [ON]': 'Show Grid [ON]', 'グリッドを表示 [OFF]': 'Show Grid [OFF]',
    'カラー / スウォッチ': 'Color / Swatches', '色調補正プリセット': 'Adjustment Presets',
    'ツールバー 表示/非表示': 'Toggle Toolbar', 'オプションバー 表示/非表示': 'Toggle Option Bar',
    '右パネルドック 表示/非表示': 'Toggle Right Dock', '下部操作バー 表示/非表示': 'Toggle Context Bar',
    'ワークスペースを左右反転': 'Flip Workspace Layout', 'ワークスペースを左右反転 [ON]': 'Flip Workspace Layout [ON]',
    'ワークスペースをリセット': 'Reset Workspace', '統合API仕様 (window.projectAssets)': 'Integration API Docs',
    'Project-Mix Image について': 'About Project-Mix Image', 'PhotoForge Studio について': 'About Project-Mix Image',
    'バージョン情報': 'About', '拡張スロット (未接続)': 'Extension Slot (Standby)',

    // パネルタブ・ステータスバー・コンテキストバー
    'ナビゲーター': 'Navigator', 'カラー': 'Color', 'ヒストグラム': 'Histogram', '情報': 'Info',
    'レイヤー': 'Layers', 'ヒストリー': 'History', 'チャンネル[拡張]': 'Channels[Ext]',
    '統合アセット': 'Shared Assets', 'アクション': 'Actions',
    'ビューポート': 'Viewport', '全体表示': 'Fit Screen', '左右反転': 'Mirror',
    '回転リセット': 'Reset Rot', '選択解除': 'Deselect', '生成塗りつぶし [拡張]': 'Gen Fill [Ext]',
    'AI生成塗りつぶし（拡張スロット）': 'AI Generative Fill (Extension Slot)',
    'ドラッグしてパネル幅を調整': 'Drag to resize panel width',
    'ズーム倍率を入力してEnter': 'Enter zoom percentage and press Enter',
    'クリックで表示情報を切替': 'Click to cycle document info',
    'クリックで回転を0°にリセット': 'Click to reset rotation to 0°',
    'window.projectAssets 登録数': 'window.projectAssets count',
    '縮小': 'Zoom Out', '拡大': 'Zoom In', 'ズーム倍率': 'Zoom Level',
    '左右にドラッグして数値変更': 'Drag horizontally to adjust',

    // 描画モード（全27種）
    '通常': 'Normal', 'ディザ合成': 'Dissolve', 'ディザ合成 [拡張]': 'Dissolve',
    '比較 (暗)': 'Darken', '乗算': 'Multiply', '焼き込みカラー': 'Color Burn',
    '焼き込み (リニア)': 'Linear Burn', '焼き込み (リニア) [拡張]': 'Linear Burn', 'カラー比較 (暗)': 'Darker Color',
    '比較 (明)': 'Lighten', 'スクリーン': 'Screen', '覆い焼きカラー': 'Color Dodge',
    '覆い焼き (リニア) - 加算': 'Linear Dodge (Add)', 'カラー比較 (明)': 'Lighter Color',
    'オーバーレイ': 'Overlay', 'ソフトライト': 'Soft Light', 'ハードライト': 'Hard Light',
    'ビビッドライト': 'Vivid Light', 'リニアライト': 'Linear Light', 'ピンライト': 'Pin Light', 'ハードミックス': 'Hard Mix',
    '差の絶対値': 'Difference', '除外': 'Exclusion', '減算': 'Subtract', '除算': 'Divide',
    '色相': 'Hue', '彩度': 'Saturation', '輝度': 'Luminosity',

    // 色調補正名・パラメータ
    '明るさ・コントラスト': 'Brightness/Contrast', 'コントラスト': 'Contrast', '従来方式を使用': 'Use Legacy',
    'レベル補正': 'Levels', 'チャンネル': 'Channel', 'レッド': 'Red', 'グリーン': 'Green', 'ブルー': 'Blue',
    '入力 黒点': 'Input Shadows', '入力 ガンマ': 'Input Gamma', '入力 白点': 'Input Highlights',
    '出力 黒レベル': 'Output Shadows', '出力 白レベル': 'Output Highlights',
    'トーンカーブ (グラフ)': 'Curves (Graph)', 'RGB 全体': 'RGB Master', 'レッド (R)': 'Red (R)', 'グリーン (G)': 'Green (G)', 'ブルー (B)': 'Blue (B)',
    '-- カーブプリセット --': '-- Curve Presets --', 'リニア (初期値)': 'Linear (Default)', 'S字コントラスト': 'S-Curve Contrast',
    'マット調 (黒持ち上げ)': 'Matte (Fade Blacks)', '明るく': 'Lighter', '暗く': 'Darker',
    '左クリック追加 / 右クリック削除': 'Left-click: Add / Right-click: Delete',
    'カラーグレーディング (3ホイール)': 'Color Grading (3-Way)',
    'シャドウ (Lift)': 'Shadows (Lift)', '中間調 (Gamma)': 'Midtones (Gamma)', 'ハイライト (Gain)': 'Highlights (Gain)',
    'シャドウ色相': 'Shadow Hue', 'シャドウ強さ': 'Shadow Sat', 'シャドウ輝度 (Lift)': 'Shadow Lift',
    '中間調色相': 'Midtone Hue', '中間調強さ': 'Midtone Sat', '中間調輝度 (Gamma)': 'Midtone Gamma',
    'ハイライト色相': 'Highlight Hue', 'ハイライト強さ': 'Highlight Sat', 'ハイライト輝度 (Gain)': 'Highlight Gain',
    '露光量': 'Exposure', 'オフセット': 'Offset', 'ガンマ補正': 'Gamma Correction',
    '自然な彩度': 'Vibrance', '色相・彩度': 'Hue/Saturation', '明度': 'Lightness', '色彩の統一': 'Colorize',
    'カラーバランス': 'Color Balance', 'シアン - レッド': 'Cyan - Red', 'マゼンタ - グリーン': 'Magenta - Green', 'イエロー - ブルー': 'Yellow - Blue',
    '階調バランス': 'Tone Balance', 'シャドウ': 'Shadows', '中間調': 'Midtones', 'ハイライト': 'Highlights', '輝度を保持': 'Preserve Luminosity',
    '白黒': 'Black & White', 'イエロー': 'Yellow', 'シアン': 'Cyan', 'マゼンタ': 'Magenta', '着色 (セピア調)': 'Tint (Sepia)',
    'レンズフィルター': 'Photo Filter', 'フィルター': 'Filter', '温調フィルター (85)': 'Warming Filter (85)', '温調フィルター (81)': 'Warming Filter (81)',
    '寒色フィルター (80)': 'Cooling Filter (80)', '寒色フィルター (82)': 'Cooling Filter (82)', 'セピア': 'Sepia', '密度': 'Density',
    'チャンネルミキサー': 'Channel Mixer', '出力チャンネル': 'Output Channel', '定数': 'Constant', 'モノクローム': 'Monochrome',
    'カラールックアップ (LUT)': 'Color Lookup (LUT)', '3DLUTファイル': '3DLUT File',
    '階調の反転': 'Invert', 'ポスタリゼーション': 'Posterize', '階調数': 'Levels',
    'しきい値': 'Threshold', 'しきい値レベル': 'Threshold Level',
    'グラデーションマップ': 'Gradient Map', 'シャドウ色': 'Shadow Color', 'ハイライト色': 'Highlight Color', '逆方向': 'Reverse',
    '特定色域の選択': 'Selective Color', 'レッド系': 'Reds', 'イエロー系': 'Yellows', 'グリーン系': 'Greens', 'シアン系': 'Cyans',
    'ブルー系': 'Blues', 'マゼンタ系': 'Magentas', '白色系': 'Whites', '中間色系': 'Neutrals', 'ブラック系': 'Blacks', 'ブラック': 'Black',
    'シャドウ・ハイライト': 'Shadows/Highlights', 'シャドウ量': 'Shadow Amount', 'ハイライト量': 'Highlight Amount', '中間調コントラスト': 'Midtone Contrast',
    '彩度を下げる': 'Desaturate', '自動トーン補正': 'Auto Tone', '自動コントラスト': 'Auto Contrast', '自動カラー補正': 'Auto Color',

    // ツール名・ツールバー・ツールチップ
    'ツールバーを2列表示にする': 'Switch Toolbar to 2 Columns',
    'ツールバーを1列表示にする': 'Switch Toolbar to 1 Column',
    '[右下三角クリックで切替]': '[Click corner triangle to switch]',
    'サブツールを選択': 'Select Sub-tool',
    '入れ替え (X)': 'Swap Colors (X)', '初期設定 (D)': 'Default Colors (D)',
    '描画色': 'FG Color', '背景色': 'BG Color', 'クイックマスク (Q)': 'Quick Mask (Q)',
    '移動ツール': 'Move Tool', '長方形選択ツール': 'Rectangular Marquee Tool', '楕円形選択ツール': 'Elliptical Marquee Tool',
    '1行選択ツール': 'Single Row Marquee Tool', '1列選択ツール': 'Single Column Marquee Tool',
    'なげなわツール': 'Lasso Tool', '多角形選択ツール': 'Polygonal Lasso Tool', 'マグネット選択ツール': 'Magnetic Lasso Tool',
    'オブジェクト選択ツール': 'Object Selection Tool', 'クイック選択ツール': 'Quick Selection Tool', '自動選択ツール': 'Magic Wand Tool',
    '切り抜きツール': 'Crop Tool', 'スポイトツール': 'Eyedropper Tool', 'カラーサンプラーツール': 'Color Sampler Tool',
    'ものさしツール': 'Ruler Tool', 'スポット修復ブラシツール': 'Spot Healing Brush Tool',
    'ブラシツール': 'Brush Tool', '鉛筆ツール': 'Pencil Tool', 'コピースタンプツール': 'Clone Stamp Tool',
    '消しゴムツール': 'Eraser Tool', 'マジック消しゴムツール': 'Magic Eraser Tool',
    'グラデーションツール': 'Gradient Tool', '塗りつぶしツール': 'Paint Bucket Tool',
    'ぼかしツール': 'Blur Tool', 'シャープツール': 'Sharpen Tool', '指先ツール': 'Smudge Tool',
    '覆い焼きツール': 'Dodge Tool', '焼き込みツール': 'Burn Tool', 'スポンジツール': 'Sponge Tool',
    'ペンツール (ベジェパス)': 'Pen Tool (Bezier Path)', '文字ツール (横書き/縦書き)': 'Type Tool (H/V)',
    'シェイプツール': 'Shape Tool', '手のひらツール': 'Hand Tool', '画面回転ツール': 'Rotate View Tool', 'ズームツール': 'Zoom Tool',

    // オプションバー
    '長方形選択': 'Rect Marquee', '楕円形選択': 'Elliptical Marquee', '1行選択': 'Single Row', '1列選択': 'Single Column',
    'なげなわ': 'Lasso', '多角形選択': 'Polygonal Lasso', 'マグネット選択': 'Magnetic Lasso',
    'オブジェクト選択': 'Object Selection', 'クイック選択': 'Quick Selection', '自動選択': 'Magic Wand',
    '切り抜き': 'Crop', 'スポイト': 'Eyedropper', 'カラーサンプラー': 'Color Sampler', 'スポット修復': 'Spot Healing',
    'ブラシ': 'Brush', '鉛筆': 'Pencil', 'コピースタンプ': 'Clone Stamp', '消しゴム': 'Eraser', 'マジック消しゴム': 'Magic Eraser',
    'グラデーション': 'Gradient', '塗りつぶし': 'Paint Bucket', '覆い焼き': 'Dodge', '焼き込み': 'Burn', 'スポンジ': 'Sponge',
    'ペン': 'Pen', '文字': 'Type', 'シェイプ': 'Shape', '手のひら': 'Hand', '画面回転': 'Rotate View', 'ズーム': 'Zoom',
    'サイズ:': 'Size:', '硬さ:': 'Hardness:', '不透明度:': 'Opacity:', '流量:': 'Flow:',
    'モード:': 'Mode:', 'スムージング:': 'Smoothing:', '対称:': 'Symmetry:', 'オフ': 'Off',
    '垂直': 'Vertical', '水平': 'Horizontal', '2軸': 'Dual Axis', 'マンダラ': 'Mandala', '分割:': 'Segments:',
    '自動選択:': 'Auto-Select:', 'バウンディングボックス': 'Show Transform Controls',
    '上端': 'Align Top', '垂直中央': 'Align Vertical Centers', '下端': 'Align Bottom',
    '左端': 'Align Left', '水平中央': 'Align Horizontal Centers', '右端': 'Align Right',
    '垂直等間隔': 'Distribute Vertically', '水平等間隔': 'Distribute Horizontally',
    '整列先:': 'Align To:', 'キャンバス': 'Canvas', '選択範囲': 'Selection',
    '新規': 'New', '追加 (Shift)': 'Add (Shift)', '削除 (Alt)': 'Subtract (Alt)', '交差 (Shift+Alt)': 'Intersect (Shift+Alt)',
    'ぼかし:': 'Blur:', 'アンチエイリアス': 'Anti-alias', 'スタイル:': 'Style:',
    '標準': 'Normal', '比率固定': 'Fixed Ratio', '固定': 'Fixed Size', '幅:': 'W:', '高さ:': 'H:',
    '許容値:': 'Tolerance:', '隣接': 'Contiguous', '全レイヤー': 'Sample All Layers',
    '被写体を選択': 'Select Subject', 'デバイス': 'Device', 'クラウド [拡張]': 'Cloud [Ext]',
    '選択とマスク...': 'Select and Mask...', 'コントラスト:': 'Contrast:', '頻度:': 'Frequency:',
    'サンプル:': 'Sample:', 'ポイント': 'Point', 'すべて': 'All', '現在レイヤー': 'Current Layer', '対象:': 'Target:',
    '現在のレイヤー': 'Current Layer', 'すべてのレイヤー': 'All Layers', '調整': 'Aligned', 'Alt+クリックでソース指定': 'Alt+Click to define source',
    '強さ:': 'Strength:', '指先ペイント': 'Finger Painting', '範囲:': 'Range:', '露光量:': 'Exposure:', '彩度を上げる': 'Saturate',
    'ブロック': 'Block', '自動消去': 'Auto Erase', '形式:': 'Gradient:', '描画色→背景色': 'FG to BG', '描画色→透明': 'FG to Transparent',
    '線形': 'Linear', '円形': 'Radial', '角度': 'Angle', '反射': 'Reflected', 'ひし形': 'Diamond',
    '比率:': 'Ratio:', '比率なし': 'Unconstrained', '元の比率': 'Original Ratio',
    'ガイド:': 'Overlay:', '三分割法': 'Rule of Thirds', 'グリッド': 'Grid', '対角線': 'Diagonal', '黄金比': 'Golden Ratio', '非表示': 'Hidden',
    '切り抜いたピクセルを削除': 'Delete Cropped Pixels', 'キャンセル (Esc)': 'Cancel (Esc)', '実行 (Enter)': 'Commit (Enter)', '確定 (Enter)': 'Commit (Enter)',
    '縦横比維持': 'Maintain Aspect', '回転:': 'Angle:', '水平反転': 'Flip H', '垂直反転': 'Flip V',
    'ラバーバンド': 'Rubber Band', '線幅:': 'Width:', '選択範囲を作成': 'Make Selection', 'パスを塗りつぶし': 'Fill Path',
    '境界線で描く': 'Stroke Path', 'パスを削除': 'Delete Path',
    '向き:': 'Orient:', '横書き': 'Horizontal', '縦書き': 'Vertical', 'フォント:': 'Font:',
    'ゴシック': 'Gothic', '明朝': 'Mincho', '等幅': 'Monospace', 'ワープ:': 'Warp:', 'なし': 'None',
    '円弧': 'Arc', '旗': 'Flag', '波形': 'Wave', '膨張': 'Bulge', '選択テキストを編集...': 'Edit Selected Text...',
    '長方形': 'Rectangle', '楕円形': 'Ellipse', '三角形': 'Triangle', '多角形/星': 'Polygon / Star', 'ライン': 'Line',
    '塗り:': 'Fill:', '境界線:': 'Stroke:', '太さ:': 'Width:', '角丸:': 'Radius:', '辺数:': 'Sides:', '星形': 'Star',
    '+ 拡大': '+ Zoom In', '- 縮小': '- Zoom Out', 'スクラブズーム': 'Scrubby Zoom', '表示をリセット': 'Reset View',
    'レイヤーの角度補正': 'Straighten Layer', 'クリア': 'Clear', 'すべてをクリア': 'Clear All',
    'ドラッグして2点間の距離・角度を計測': 'Drag to measure distance and angle between two points',
    '後続工程で有効化されます': 'Available in an upcoming update',

    // パネル群・レイヤースタイル・マスク・アクション・情報
    'RGB カラー値': 'RGB Values', '座標 / Hex': 'XY / Hex', 'ドキュメント仕様': 'Document Spec',
    'カラーサンプラー (#1-#10)': 'Color Samplers (#1-#10)', 'アクティブなドキュメントはありません': 'No active document',
    'スウォッチ': 'Swatches', '+ 現在の色を追加': '+ Add Current', 'チャンネル:': 'Channel:', '更新': 'Refresh',
    'RGB カラー': 'RGB Color', '輝度 (Luminosity)': 'Luminosity', '平均: -- | ピクセル数: --': 'Mean: -- | Pixels: --',
    '描画モード': 'Blend Mode', 'レイヤー不透明度 (%)': 'Layer Opacity (%)', 'ロック:': 'Lock:',
    '透明ピクセルをロック': 'Lock Transparent Pixels', '画像ピクセルをロック': 'Lock Image Pixels',
    '位置をロック': 'Lock Position', 'すべてをロック': 'Lock All', '前面へ': 'Bring Forward', '背面へ': 'Send Backward',
    'クリッピングマスク': 'Clipping Mask', '複製': 'Duplicate', '削除': 'Delete',
    'レイヤーを非表示にする': 'Hide Layer', 'レイヤーを表示する': 'Show Layer',
    'グループを折りたたむ': 'Collapse Group', 'グループを展開': 'Expand Group',
    '調整レイヤー': 'Adjustment Layer', 'クリックでマスク編集 / 右クリックでマスク管理': 'Click: Edit Mask / Right-click: Mask Options',
    'ダブルクリックで名前を変更': 'Double-click to rename', 'レイヤースタイルを編集': 'Edit Layer Style', 'ロック中': 'Locked',
    'レイヤーマスクを有効にする': 'Enable Layer Mask', 'レイヤーマスクを無効にする': 'Disable Layer Mask',
    'マスクの白黒を反転': 'Invert Mask', 'レイヤーマスクを適用 (確定結合)': 'Apply Layer Mask', 'レイヤーマスクを削除': 'Delete Layer Mask',
    'ベベルとエンボス': 'Bevel & Emboss', '境界線': 'Stroke', 'シャドウ (内側)': 'Inner Shadow', '光彩 (内側)': 'Inner Glow',
    'サテン': 'Satin', 'カラーオーバーレイ': 'Color Overlay', 'グラデーションオーバーレイ': 'Gradient Overlay',
    '光彩 (外側)': 'Outer Glow', 'ドロップシャドウ': 'Drop Shadow',
    '色:': 'Color:', '開始色:': 'Start:', '終了色:': 'End:', '不透明度%:': 'Opacity %:',
    '※全面不透明の「背景」レイヤーでは外側の影・境界線が見えません。カラーオーバーレイや内側効果、または「サンプル図形」等の切り抜きレイヤーでお試しください。': 'Note: Outer shadows and strokes are not visible on an opaque Background layer. Try Color Overlay, inner effects, or a non-background layer.',
    '非直線ヒストリー': 'Non-Linear History', '過去の状態に戻ってから別操作をしても元の履歴を保持': 'Keep future history branches when editing from a past state',
    '戻る': 'Undo', '進む': 'Redo', '新規アクション': 'New Action',
    '記録開始 (Rec)': 'Record', '記録停止': 'Stop Rec', '再生 (Play)': 'Play', '複数画像へバッチ実行...': 'Batch Process Files...',
    'ステップがありません。「記録開始」を押してフィルターや色調補正を実行してください。': 'No steps recorded. Click Record and apply filters or adjustments.',
    'RGB 合成チャンネル': 'RGB Composite', 'CMYK / 特色チャンネル [拡張スロット]': 'CMYK / Spot Channels [Extension Slot]',
    '印刷用CMYK分版はネイティブ/ICC接続時に有効化されます。': 'CMYK separation is enabled when connected to Native/ICC backend.',
    '合成画像を登録': 'Sync Merged', 'レイヤーを登録': 'Sync Layer', '登録済みアセットはありません。': 'No registered assets.',

    // ダイアログ・書き出し・テキスト・環境設定・サンプル名
    'プレビュー (チェック解除で元画像と比較)': 'Preview (uncheck to compare with original)',
    '初期値に戻す': 'Reset', '調整レイヤーとして作成 (非破壊)': 'Create Adjustment Layer', '適用 (OK)': 'Apply (OK)',
    'キャンセル': 'Cancel', '作成': 'Create', '完了': 'Done', '適用': 'Apply', '書き出し': 'Export',
    '推定ファイルサイズ: 計算中...': 'Est. File Size: Calculating...', '形式:': 'Format:', '透明:': 'Transparency:',
    '画質 (%):': 'Quality (%):', 'スケール:': 'Scale:', '1x (等倍)': '1x (Original)', 'カスタム': 'Custom',
    '幅 (px):': 'Width (px):', '高さ (px):': 'Height (px):', '共通アセット:': 'Shared Assets:', '書き出し時に登録': 'Sync on Export',
    '新規テキスト作成': 'Create Text Layer', 'フォント選択:': 'Font:', 'PC読込': 'Load PC Fonts',
    'PCにインストール済みのフォントを取得': 'Load fonts installed on this PC',
    'フォント名直接入力:': 'Custom Font:', '任意のフォント名 (空欄なら上の選択を使用)': 'Custom font family (leave blank to use above)',
    '向き / サイズ:': 'Orient / Size:', '太さ / 装飾:': 'Weight / Style:',
    '標準 (400)': 'Regular (400)', '中太 (600)': 'SemiBold (600)', '太字 (700)': 'Bold (700)', '極太 (900)': 'Black (900)',
    '斜体': 'Italic', '文字色': 'Text Color', '文字の枠線 (フチ):': 'Text Outline:', 'ドロップシャドウ:': 'Drop Shadow:',
    'テキストワープ:': 'Text Warp:', 'サンプル文字': 'Sample Text',
    '出力モード:': 'Output Mode:', '通常テキストレイヤー': 'Standard Type Layer', '文字マスク (選択範囲を作成)': 'Type Mask (Create Selection)',
    '環境設定': 'Preferences', 'UI言語 (Language):': 'UI Language:', 'UIカラーテーマ:': 'UI Color Theme:',
    'ダークグレー (標準)': 'Dark Gray (Default)', 'ディープダーク (最暗)': 'Deep Dark (Darkest)', 'ミディアムグレー (CS6風)': 'Medium Gray (CS6)',
    'ツールバー列数:': 'Toolbar Columns:', '1列': '1 Column', '2列': '2 Columns', '左右反転レイアウト:': 'Flip Workspace:',
    '最大ヒストリー保持数:': 'Max History States:', 'クイック書き出し形式:': 'Quick Export Format:',
    '方向:': 'Orientation:', '垂直 (縦線)': 'Vertical', '水平 (横線)': 'Horizontal', '位置 (px):': 'Position (px):',
    '画像解像度': 'Image Size', '縦横比固定:': 'Constrain Proportions:', '補間:': 'Resample:',
    'バイキュービック': 'Bicubic', 'ニアレストネイバー': 'Nearest Neighbor',
    '現在:': 'Current:', '新しい幅 (px):': 'New Width (px):', '新しい高さ (px):': 'New Height (px):',
    '基準位置:': 'Anchor:', '拡張カラー:': 'Extension Color:', '透明': 'Transparent', '白': 'White', '黒': 'Black',
    '新規ドキュメント': 'New Document', 'プリセット:': 'Preset:', 'ドキュメント名:': 'Name:', '解像度 (ppi):': 'Resolution (ppi):',
    'キャンバス:': 'Background:', 'カンバス:': 'Background:',
    'サンプルキャンバス': 'Sample Canvas', 'サンプル図形': 'Sample Shape', '背景': 'Background',
    'ペンシェイプ': 'Pen Shape', 'ペーストされたレイヤー': 'Pasted Layer',
    'セピア写真仕上げ (プリセット)': 'Sepia Tone Finish (Preset)',
    'ハイコントラスト白黒 (プリセット)': 'High Contrast B&W (Preset)',
    'ソフトフォーカス強調 (プリセット)': 'Soft Glow Enhance (Preset)'
  };

  const REGEX_TRANSLATIONS = [
    [/^共通アセット:\s*(\d+)件$/, 'Shared Assets: $1'],
    [/^角度:\s*(-?\d+)°$/, 'Angle: $1°'],
    [/^ドキュメントなし$/, 'No Document'],
    [/^メモリ:\s*(.+?)\s*\((\d+)\s*レイヤー\)$/, 'Memory: $1 ($2 layers)'],
    [/^レイヤー数:\s*(\d+)\s*\|\s*(.+)$/, 'Layers: $1 | $2'],
    [/^window\.projectAssets 登録済み \((\d+)件\)$/, 'window.projectAssets ($1 items)'],
    [/^平均輝度:\s*([\d.]+)\s*\|\s*画像:\s*(\d+)\s*x\s*(\d+)\s*px$/, 'Mean Lum: $1 | Size: $2 x $3 px'],
    [/^出力サイズ:\s*(\d+)\s*x\s*(\d+)\s*px\s*\|\s*(.+)$/, 'Output: $1 x $2 px | $3'],
    [/^登録数:\s*(\d+)\s*\/\s*10(.*)$/, 'Samplers: $1 / 10 (Compare in Info panel)'],
    [/^輝度:\s*(-?\d+)$/, 'Lum: $1'],
    [/^入力:(\d+)\s+出力:(\d+)$/, 'In:$1  Out:$2'],
    [/^マスク管理:\s*(.+)$/, 'Mask Options: $1'],
    [/^レイヤースタイル:\s*(.+)$/, 'Layer Style: $1'],
    [/^テキスト編集:\s*(.+)$/, 'Edit Text: $1'],
    [/^マスク編集モード \((.+)\)$/, 'Mask Edit Mode ($1)'],
    [/^切り抜き \((.+)\)$/, 'Cutout ($1)'],
    [/^選択範囲コピー \((.+)\)$/, 'Copy Selection ($1)'],
    [/^選択範囲カット \((.+)\)$/, 'Cut Selection ($1)'],
    [/^呼び出し元:\s*(.+)$/, 'Source: $1'],
    [/^クイック書き出し \((.+)\)$/, 'Quick Export ($1)'],
    [/^前回のフィルター \((.+)\)$/, (_, n) => `Last Filter (${JA_TO_EN[n] || n})`],
    [/^サンプルキャンバス(.*)$/, 'Sample Canvas$1'],
    [/^名称未設定-(\d+)(.*)$/, 'Untitled-$1$2'],
    [/^レイヤー (\d+)$/, 'Layer $1'],
    [/^グループ (\d+)$/, 'Group $1'],
    [/^アクション (\d+)$/, 'Action $1'],
    [/^調整:\s*(.+)$/, (_, n) => `Adjustment: ${JA_TO_EN[n] || n}`],
    [/^(.+) のコピー$/, '$1 copy'],
    [/^(.+?)\s*(\([A-Z]\))?\s*\[右下三角クリックで切替\]$/, (_, lbl, sc) => `${JA_TO_EN[lbl] || lbl}${sc ? ' ' + sc : ''} [Click corner triangle to switch]`],
    [/^(.+?)\s*\(([A-Z])\)$/, (m, lbl, sc) => (JA_TO_EN[lbl] ? `${JA_TO_EN[lbl]} (${sc})` : m)],
    [/^(.+)\.\.\.$/, (m, p1) => (JA_TO_EN[p1] ? JA_TO_EN[p1] + '...' : m)]
  ];

  class PreferencesStore {
    constructor() {
      this.data = {
        language: 'ja',
        theme: 'dark',
        checkerSize: 16,
        historyStates: Constants.MAX_HISTORY_STATES || 50,
        quickExportFormat: 'png',
        rightDockWidth: 340,
        topPanelHeight: 210,
        toolBarCols: 1,
        workspaceFlipped: false
      };
      this._load();
    }

    _load() {
      try {
        const raw = global.localStorage?.getItem(STORAGE_KEY);
        if (raw) Object.assign(this.data, JSON.parse(raw));
      } catch (e) { /* ignore */ }
    }

    save() {
      try { global.localStorage?.setItem(STORAGE_KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ }
    }

    applyAll() {
      const root = document.documentElement;
      if (this.data.theme === 'darker') {
        root.style.setProperty('--bg-app', '#181818');
        root.style.setProperty('--bg-surface', '#252525');
        root.style.setProperty('--bg-surface-header', '#1e1e1e');
      } else if (this.data.theme === 'medium') {
        root.style.setProperty('--bg-app', '#333333');
        root.style.setProperty('--bg-surface', '#464646');
        root.style.setProperty('--bg-surface-header', '#3c3c3c');
      } else {
        root.style.setProperty('--bg-app', '#222222');
        root.style.setProperty('--bg-surface', '#323232');
        root.style.setProperty('--bg-surface-header', '#2a2a2a');
      }
      if (PE.History) PE.History.maxStates = Math.max(10, Math.min(200, Number(this.data.historyStates) || 50));
      if (PE.I18n && PE.I18n.lang !== this.data.language) PE.I18n.setLanguage(this.data.language, false);

      const dock = document.getElementById('right-dock');
      if (dock && this.data.rightDockWidth) dock.style.width = `${this.data.rightDockWidth}px`;
      const topGroup = document.querySelector('.panel-group[data-group="top"]');
      if (topGroup && this.data.topPanelHeight) topGroup.style.height = `${this.data.topPanelHeight}px`;
      const tb = document.getElementById('tool-bar');
      if (tb) tb.classList.toggle('two-cols', this.data.toolBarCols === 2);
      const ws = document.getElementById('workspace');
      if (ws) ws.classList.toggle('flipped-layout', !!this.data.workspaceFlipped);

      Events.emit('preferences:changed', { prefs: this.data });
    }
  }

  class I18nEngine {
    constructor() {
      this.lang = 'ja';
      this._isApplying = false;
      this._observer = null;
      this._bodyObserver = null;
    }

    init() {
      this.lang = PE.Preferences.data.language || 'ja';
      this._startObserver();
      this.applyToDocument();
    }

    setLanguage(lang, save = true) {
      this.lang = lang === 'en' ? 'en' : 'ja';
      if (save) { PE.Preferences.data.language = this.lang; PE.Preferences.save(); }
      document.documentElement.lang = this.lang;
      this.applyToDocument();
      Events.emit('language:changed', { lang: this.lang });
    }

    translateText(jaText) {
      if (!jaText || this.lang === 'ja') return jaText;
      const trimmed = jaText.trim();
      if (!trimmed) return jaText;
      if (JA_TO_EN[trimmed]) return jaText.replace(trimmed, JA_TO_EN[trimmed]);
      for (const [re, rep] of REGEX_TRANSLATIONS) {
        if (re.test(trimmed)) return jaText.replace(trimmed, typeof rep === 'function' ? trimmed.replace(re, rep) : trimmed.replace(re, rep));
      }
      return jaText;
    }

    applyToDocument() {
      this._isApplying = true;
      try {
        for (const id of ['app-root', 'modal-overlay']) {
          const el = document.getElementById(id);
          if (el) this._walkAndTranslate(el);
        }
        document.querySelectorAll('.tool-flyout').forEach((el) => this._walkAndTranslate(el));
      } finally { this._isApplying = false; }
    }

    _translateAttr(el, attrName, origKey) {
      const val = el.getAttribute(attrName);
      if (val && /[\u3040-\u30ff\u4e00-\u9faf]/.test(val)) {
        el[origKey] = val;
      }
      if (el[origKey] !== undefined) {
        const target = this.lang === 'en' ? this.translateText(el[origKey]) : el[origKey];
        if (val !== target) el.setAttribute(attrName, target);
      }
    }

    _walkAndTranslate(root) {
      if (!root) return;
      if (root.nodeType === 1) {
        this._translateAttr(root, 'title', '_origJaTitle');
        this._translateAttr(root, 'placeholder', '_origJaPlaceholder');
        this._translateAttr(root, 'aria-label', '_origJaAria');
      }

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const tag = node.parentElement?.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') continue;
        const cur = node.nodeValue;
        if (!cur || !cur.trim()) continue;
        if (/[\u3040-\u30ff\u4e00-\u9faf]/.test(cur)) node._origJa = cur;
        if (node._origJa !== undefined) {
          const target = this.lang === 'en' ? this.translateText(node._origJa) : node._origJa;
          if (cur !== target) node.nodeValue = target;
        }
      }

      if (root.querySelectorAll) {
        root.querySelectorAll('[title]').forEach((el) => this._translateAttr(el, 'title', '_origJaTitle'));
        root.querySelectorAll('[placeholder]').forEach((el) => this._translateAttr(el, 'placeholder', '_origJaPlaceholder'));
        root.querySelectorAll('[aria-label]').forEach((el) => this._translateAttr(el, 'aria-label', '_origJaAria'));
      }
    }

    _startObserver() {
      if (!this._observer) {
        this._observer = new MutationObserver((mutations) => {
          if (this._isApplying || this.lang === 'ja') return;
          this._isApplying = true;
          try {
            for (const m of mutations) {
              if (m.type === 'childList') {
                m.addedNodes.forEach((n) => {
                  if (n.nodeType === 1) this._walkAndTranslate(n);
                  else if (n.nodeType === 3 && n.parentElement) this._walkAndTranslate(n.parentElement);
                });
              } else if (m.type === 'characterData' && m.target.parentElement) {
                this._walkAndTranslate(m.target.parentElement);
              } else if (m.type === 'attributes' && m.target?.nodeType === 1) {
                this._translateAttr(m.target, 'title', '_origJaTitle');
                this._translateAttr(m.target, 'placeholder', '_origJaPlaceholder');
                this._translateAttr(m.target, 'aria-label', '_origJaAria');
              }
            }
          } finally { this._isApplying = false; }
        });
        const cfg = {
          childList: true, subtree: true, characterData: true,
          attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label']
        };
        document.getElementById('app-root') && this._observer.observe(document.getElementById('app-root'), cfg);
        document.getElementById('modal-overlay') && this._observer.observe(document.getElementById('modal-overlay'), cfg);
      }

      if (!this._bodyObserver && document.body) {
        this._bodyObserver = new MutationObserver((mutations) => {
          if (this._isApplying || this.lang === 'ja') return;
          this._isApplying = true;
          try {
            for (const m of mutations) {
              m.addedNodes.forEach((n) => {
                if (n.nodeType === 1 && n.classList?.contains('tool-flyout')) {
                  this._walkAndTranslate(n);
                }
              });
            }
          } finally { this._isApplying = false; }
        });
        this._bodyObserver.observe(document.body, { childList: true });
      }
    }
  }

  PE.Preferences = new PreferencesStore();
  PE.I18n = new I18nEngine();
})(window);