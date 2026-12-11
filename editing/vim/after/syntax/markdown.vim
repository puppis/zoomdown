" Highlighting of ZoomDown containers, directives and attributes on top of Markdown.
let s:kinds = 'slide\|styles\|group\|element\|align\|grid\|stack\|columns\|column\|multicol\|graph\|timeline\|notes\|component\|slot'
execute 'syntax match zoomdownContainer /^\s*:\{3,}\s*\%(' . s:kinds . '\)\?/ contains=zoomdownKeyword'
execute 'syntax match zoomdownKeyword /\<\%(' . s:kinds . '\)\>/ contained'
syntax match zoomdownDirective /^\s*\[\[[a-z][a-z-]*:/ contains=zoomdownDirectiveName
syntax match zoomdownDirectiveName /[a-z][a-z-]*/ contained
syntax match zoomdownDirectiveEnd /\]\]\s*$/
syntax match zoomdownId /#[[:alpha:]_][[:alnum:]_.-]*/
syntax match zoomdownAttribute /\<[[:alpha:]][[:alnum:]_-]*\ze=/
syntax match zoomdownArrow /->/
" Attributes at the end of a heading or inside emphasis and links, too.
syntax cluster markdownInline add=zoomdownId,zoomdownAttribute,zoomdownArrow

" A container's contents are read relative to its fence, so indentation makes no code block in a
" deck: only fenced listings are code. Other Markdown files keep their indented code blocks.
if expand('%:e') ==? 'zd'
  syntax clear markdownCodeBlock
  syntax region markdownCodeBlock matchgroup=markdownCodeDelimiter start="^\s*\z(`\{3,\}\).*$" end="^\s*\z1\ze\s*$" keepend
  syntax region markdownCodeBlock matchgroup=markdownCodeDelimiter start="^\s*\z(\~\{3,\}\).*$" end="^\s*\z1\ze\s*$" keepend
  " Formulas: a star or an underscore in $…$ or $$…$$ opens no emphasis, which would run on
  " over the lines that follow.
  syntax region zoomdownMath start="\\\@<!\$" skip="\\\$" end="\$" oneline keepend
  syntax region zoomdownMath start="\\\@<!\$\$" skip="\\\$" end="\$\$" keepend
  syntax cluster markdownInline add=zoomdownMath
  highlight default link zoomdownMath Special
endif

highlight default link zoomdownContainer PreProc
highlight default link zoomdownKeyword Keyword
highlight default link zoomdownDirective PreProc
highlight default link zoomdownDirectiveName Keyword
highlight default link zoomdownDirectiveEnd PreProc
highlight default link zoomdownId Identifier
highlight default link zoomdownAttribute Type
highlight default link zoomdownArrow Operator
