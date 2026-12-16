" zoomdown.vim — ZoomDown decks from Vim and Neovim, shown live in the ZoomDown app.
"
"   :ZoomDownPreview  (<leader>zb, Ctrl+Alt+B)  show the deck in the ZoomDown app; it follows each write
"   :ZoomDownJump     (<leader>zj, Ctrl+Alt+J)  show the stop of the cursor line in the app
"   :ZoomDownBuild    (<leader>zp, Ctrl+Alt+P)  export one self-contained HTML file to ./build
"
" Decks (.zd files, which ftdetect/zoomdown.vim makes Markdown) get the mappings, and so
" do .md buffers whose first lines open a slide or styles block. Nothing here writes the
" deck: the app follows when you write it yourself.
" The deck is shown with an editor command for the inverse search: E, or Shift+Cmd+click
" on an element, in the app moves this Vim to the source line. That needs a server name:
" Neovim always has one; Vim needs +clientserver and `vim --servername NAME` (gvim and
" MacVim set one by themselves).
" The commands run the zoomdown command of the ZoomDown app, which its setup links into
" /usr/local/bin (macOS) or ~/.local/bin (Linux), or puts on the PATH (Windows).
" Install: copy the `plugin`, `ftdetect` and `after` folders into ~/.vim or ~/.config/nvim
" (or point your plugin manager at ZoomDown/editing/vim).

if exists('g:loaded_zoomdown') | finish | endif
let g:loaded_zoomdown = 1

let g:zoomdown_command = get(g:, 'zoomdown_command', 'zoomdown')

" Where the ZoomDown app's setup puts the zoomdown command, which a Vim started from the
" desktop may not have on its path.
function! s:Places() abort
  let l:places = ['/usr/local/bin/zoomdown', expand('~/.local/bin/zoomdown')]
  if !empty($LOCALAPPDATA)
    call add(l:places, $LOCALAPPDATA . '\Programs\ZoomDown\resources\app\desktop\bin\win\zoomdown.cmd')
  endif
  return l:places
endfunction

" The command that runs zoomdown: g:zoomdown_command when set to something else, the command on
" Vim's path, or the one where the app's setup puts it.
function! zoomdown#Command() abort
  if g:zoomdown_command !=# 'zoomdown' | return g:zoomdown_command | endif
  if executable('zoomdown') | return 'zoomdown' | endif
  for l:place in s:Places()
    if filereadable(l:place) | return shellescape(l:place) | endif
  endfor
  throw 'ZoomDown: no zoomdown command. Set it up in the ZoomDown app (Set Up the Command, Editors and AI Assistants), or set g:zoomdown_command to its full path'
endfunction

" The deck is the Markdown file itself: its settings are in its front matter.
function! s:Deck() abort
  return expand('%:p')
endfunction

" The --editor template that opens a line in this Vim through its server, or '' without one.
function! s:EditorCommand() abort
  if empty(v:servername) | return '' | endif
  if !has('nvim') && !has('clientserver') | return '' | endif
  let l:keys = "<C-\\><C-N>:call zoomdown#Open({line}, '{file}')<CR>"
  if has('nvim')
    return '"' . v:progpath . '" --server "' . v:servername . '" --remote-send "' . l:keys . '"'
  endif
  return '"' . v:progpath . '" --servername "' . v:servername . '" --remote-send "' . l:keys . '"'
endfunction

" Called through the server by the inverse search: show FILE at LINE in a window.
function! zoomdown#Open(line, file) abort
  execute 'drop' fnameescape(a:file)
  execute a:line
  normal! zz
  redraw
endfunction

" Say how a command ended: the first line of its output when it went well, all of it otherwise.
function! s:Report(state) abort
  let l:lines = filter(copy(a:state.lines), 'v:val !=# ""')
  if a:state.status == 0
    echomsg 'ZoomDown: ' . get(l:lines, 0, 'done') . a:state.note
  else
    echohl ErrorMsg | echomsg 'ZoomDown: ' . join(l:lines, ' ') | echohl None
  endif
endfunction

function! s:Collect(state, _job, data, ...) abort
  call extend(a:state.lines, type(a:data) == type([]) ? a:data : [a:data])
endfunction

function! s:Ended(state, _job, status, ...) abort
  let a:state.status = a:status
  let a:state.exited = 1
  if a:state.closed | call s:Report(a:state) | endif
endfunction

function! s:Closed(state, _channel) abort
  let a:state.closed = 1
  if a:state.exited | call s:Report(a:state) | endif
endfunction

" Run a shell command without a window; say how it ended once it has.
function! s:Background(cmd, note) abort
  let l:state = {'lines': [], 'status': 0, 'note': a:note, 'exited': 0, 'closed': 0}
  if has('nvim')
    let l:state.closed = 1
    call jobstart(a:cmd, {'on_stdout': function('s:Collect', [l:state]), 'on_stderr': function('s:Collect', [l:state]), 'on_exit': function('s:Ended', [l:state])})
  elseif exists('*job_start')
    " Vim reports the end of the program and of its output apart: the message waits for both.
    call job_start([&shell, &shellcmdflag, a:cmd], {'out_cb': function('s:Collect', [l:state]), 'err_cb': function('s:Collect', [l:state]), 'exit_cb': function('s:Ended', [l:state]), 'close_cb': function('s:Closed', [l:state])})
  else
    let l:state.lines = split(system(a:cmd), "\n")
    let l:state.status = v:shell_error
    call s:Report(l:state)
  endif
endfunction

" What a command says when the buffer has changes the app does not see yet.
function! s:Unsaved() abort
  return &modified ? ' (unsaved changes: the app shows the deck as last written)' : ''
endfunction

" Forward search: show the stop of the cursor line in the app.
function! zoomdown#Jump() abort
  call s:Background(zoomdown#Command() . ' jump ' . shellescape(expand('%:p')) . ' ' . line('.'), s:Unsaved())
endfunction

function! s:Terminal(cmd) abort
  if has('nvim')
    botright 12split
    execute 'terminal' a:cmd
  else
    " Through the shell, which reads the quotes of the arguments; :terminal would pass them on.
    botright call term_start([&shell, &shellcmdflag, a:cmd], {'term_rows': 12})
  endif
endfunction

function! zoomdown#Preview() abort
  let l:editor = s:EditorCommand()
  echo 'ZoomDown: showing ' . expand('%:t') . '…'
  call s:Background(zoomdown#Command() . ' open ' . shellescape(s:Deck()) . (empty(l:editor) ? '' : ' --editor ' . shellescape(l:editor)), s:Unsaved())
endfunction

function! zoomdown#Build() abort
  let l:note = s:Unsaved()
  call s:Terminal(zoomdown#Command() . ' build ' . shellescape(s:Deck()) . ' -o ' . shellescape(expand('%:p:h') . '/build') . ' --one-file')
  wincmd p
  if !empty(l:note) | echo 'ZoomDown: export started' . l:note | endif
endfunction

command! ZoomDownPreview call zoomdown#Preview()
command! ZoomDownJump call zoomdown#Jump()
command! ZoomDownBuild call zoomdown#Build()

function! s:IsDeck() abort
  for l:line in getline(1, 5)
    if l:line =~# '^\s*:::\s*\%(slide\|styles\)\>' | return 1 | endif
  endfor
  return 0
endfunction

function! s:Setup() abort
  nnoremap <buffer> <silent> <leader>zb :ZoomDownPreview<CR>
  nnoremap <buffer> <silent> <leader>zj :ZoomDownJump<CR>
  nnoremap <buffer> <silent> <leader>zp :ZoomDownBuild<CR>
  " The Ctrl+Alt keys of the other editor setups, where the terminal or GUI delivers them.
  nnoremap <buffer> <silent> <C-M-b> :ZoomDownPreview<CR>
  nnoremap <buffer> <silent> <C-M-j> :ZoomDownJump<CR>
  nnoremap <buffer> <silent> <C-M-p> :ZoomDownBuild<CR>
endfunction

augroup zoomdown
  autocmd!
  autocmd BufReadPost,BufNewFile *.zd call s:Setup()
  autocmd BufReadPost,BufNewFile *.md if s:IsDeck() | call s:Setup() | endif
augroup END
