/** Tree-shaped zooming presentations that run directly in the browser. */
export { Slide, PlaceholderSlide, Visit, walk, startingSlide, resolveSize, pageSequence, DEFAULT_ANIMATION_TIME } from './slides';
export type { SlideOptions, AddChildOptions, ProgramResult, PageSequenceOptions } from './slides';
export { Transform, point, positive } from './geometry';
export type { Vec3 } from './geometry';
export {
  SlideContext,
  Presenter,
  PresenterConfig,
  transitionFromModule,
  History,
  Clip,
  PlayOp,
  WaitOp,
  FocusOp,
  DelayedAnimation,
} from './runtime';
export type {
  PresenterConfigOptions,
  CameraTransition,
  TransitionModule,
  StopOptions,
  PlayOptions,
  CameraState,
  NavigationData,
  NavigationClip,
  NavigationSlide,
  ProgressEvent,
  Op,
} from './runtime';
export { LocalScene, Display } from './display';
export { defineDeck } from './deck';
export type { DeckDefinition, ResolvedDeck, ViewportSize } from './deck';
export { runDeck, resumedClip, mountDeck } from './player/boot';
export type { RunDeckOptions, RunningDeck, MountDeckOptions, DeckHandle, DeckEvents, DeckSource } from './player/boot';
export { FEATURES, featureOf, enabledFeatures } from './player/settings';
export type { Feature } from './player/settings';
export { Player } from './player/player';
export { Stage } from './player/stage';
export { LinkLayer } from './player/links';
export { PlayerUI } from './player/ui';
export { slideKeys, bookmark } from './position';
export type { Bookmark } from './position';
export { coordinateGrid } from './guides';
export { loadDefaultFonts, DEFAULT_TEXT_FONT, DEFAULT_CODE_FONT, DEFAULT_HANDWRITING_FONT } from './fonts';
export { MATH_SIZE_RATIO } from './markup/renderer';
export * as engine from 'manim-web';
export { RasterImage, RasterMovie, RasterSource } from './raster';
export { VideoClip, VideoPlay } from './video';
export type { VideoClipOptions, VideoPlayOptions } from './video';
export { IframeHost, IFRAME_HOSTS } from './markup/iframe';
export { IframeLayer } from './player/iframes';
export type { RasterImageOptions, RasterMovieOptions } from './raster';
export {
  MarkupError, ElementSpec, GroupSpec, TableSpec, IncludeSpec, CodeSlideSpec, ImportSpec, EventSpec, ActionSpec, NextSpec, SkipNextSpec, SlideSpec, MarkupDocument,
  parseAttributes, parseColor, parseCssColor, parseAt, normalizeStyles, applyStyles, styleRoles,
} from './markup/ast';
export type { InlineSpan, AnimationStep, StepChange, VisibilityChange, SlideItem, Attributes, StyleSheet, AtExpression, ActionKind } from './markup/ast';
export { MarkupParser, ASTTransformer } from './markup/parser';
export { LayoutConfig, MarkupRenderer, placeRelative, positionAnchor, anchorPoint, elementAnchor, applyOpacity } from './markup/renderer';
export type { LayoutConfigOptions, MarkupRendererOptions } from './markup/renderer';
export { MarkupSlide, SlideBuilder } from './markup/slide';
export type { SlideNamespace, SlideBuilderOptions } from './markup/slide';
export { StyledLine, layoutParagraph, inlineWords, baselineY } from './markup/text';
export { layoutCode, codeFormulas, tokenizeCode, languageFor, codeThemeFor, DARK_CODE_THEME, LIGHT_CODE_THEME } from './markup/code';
export { registerLanguage, knownLanguage } from './markup/tokens';
export type { Language } from './markup/tokens';
export { PropertyAnimation, Tremble, makeEffect, effectFromModule, enterAnimation, exitAnimation, RATE_FUNCTIONS, EFFECT_NAMES as EFFECTS } from './animations';
export type { PropertyTargets, EffectOptions, AnimationTiming, RateFunction, TrembleOptions, EffectFactory, EffectModule } from './animations';
export type { CodeToken, CodeTheme, TokenClass, CodeLayoutOptions } from './markup/code';
export type { TextRun, MathPiece, MathFactory } from './markup/text';
export { markupDeck, loadMarkupDeck, resolveFolders, parseTheme, applyTheme, defaultTitle } from './markup/deck';
export type { ThemeParts } from './markup/deck';
export { directiveFromModule } from './directives';
export type { DirectiveOptions, DirectiveFactory, DirectiveModule } from './directives';
export { useComponent, componentParameters, COMPONENT_DIRECTIVE } from './markup/imports';
export { pdfDeck, pdfPages, pdfUrl, loadPdfJs, PdfPage, PageImage, PAGE_IMAGES, pagePixels, pageNames, pageSize, BASE_PAGE_PIXELS, MAX_PAGE_PIXELS } from './pdfdeck';
export type { PdfDeckOptions, PdfSource, PageImageOptions } from './pdfdeck';
export { slajdomatDeck, slajdomatManifestUrl, isSlajdomatManifest, placeholderBox, SlajdomatSlide, SvgPicture } from './slajdomat';
export { DensityImage, PictureStack } from './density';
export type { DensityImageOptions } from './density';
export type { SlajdomatDeckOptions, SlajdomatEvent, SlajdomatManifest } from './slajdomat';
export { expandImports, importPath, describeOrigin, IMPORT_DIRECTIVE } from './markup/imports';
export type { ExpandOptions, ExpandedSource, LineOrigin } from './markup/imports';
export type { MarkupDeckOptions, CompiledSettings } from './markup/deck';
export type { CompiledDeck } from './markup/compiled';
export { svgToMobject, loadSvgMobject, svgDrawing } from './svg';
export type { SvgDrawing, SvgImage, SvgPart, SvgImportOptions } from './svg';
export { sketch, sketchDrawable, sketchSeed, FILL_STYLES, SKETCH_SCALE } from './sketch';
export type { SketchOptions, FillStyle, OutlineMobject } from './sketch';
export { makeIcon, makeIconFromParts, iconParts, artworkFromModule, ICON_NAMES } from './icons';
export type { IconName, IconOptions, IconPart, ArtworkOptions, ArtworkFactory, ArtworkModule } from './icons';
export { blobMobject, blobOutline, blobField } from './blob';
export type { Rect, BlobOptions } from './blob';
export { pathMobject, smoothLoop, loopsMobject, circlePath, ellipsePath, rectPath, arcPath } from './paths';
export { buildChart, chartFromModule, parseChartData, chartDataFromJson, niceStep, valueAxis, CHART_TYPES, CHART_COLORS } from './charts';
export type { ChartData, ChartSeries, ChartOptions, ChartType, LabelFactory, ChartFactory, ChartModule } from './charts';
export { buildTable, TABLE_RULES } from './markup/table';
export type { TableOptions, TableRules, CellFactory } from './markup/table';
