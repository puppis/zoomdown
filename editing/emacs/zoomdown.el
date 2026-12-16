;;; zoomdown.el --- Edit ZoomDown decks shown live in the ZoomDown app  -*- lexical-binding: t; -*-

;; Keywords: multimedia, outlines
;; Package-Requires: ((emacs "27.1"))

;;; Commentary:

;; `zoomdown-mode' derives from `markdown-mode' when it is installed (plain
;; `text-mode' otherwise) and adds:
;;
;;   C-c C-b   zoomdown-preview   show the deck in the ZoomDown app
;;   C-c C-j   zoomdown-jump      show the stop of the current line in the app
;;   C-c C-p   zoomdown-build     export one self-contained HTML file
;;
;; The same three commands are also on C-M-b, C-M-j and C-M-p (Ctrl+Alt+B, J, P), the keys
;; of the other editor setups, in deck buffers only; `zoomdown-ctrl-alt-keys' turns that off.
;;
;; plus highlighting of slide containers, directives and attributes. Nothing here
;; saves the deck: the app follows when you save it yourself. The deck is shown with
;; an editor command for the inverse search: E, or Shift+Cmd+click on an element, in
;; the app brings Emacs to the source line (through the Emacs server, started if
;; needed; see `zoomdown-inverse-search').
;;
;; The commands run the zoomdown command of the ZoomDown app, which its setup links into
;; /usr/local/bin (macOS) or ~/.local/bin (Linux), or puts on the PATH (Windows).
;;
;; Install: (add-to-list 'load-path "/path/to/ZoomDown/editing/emacs")
;;          (require 'zoomdown)
;; Decks (.zd files) use the mode automatically, and so do files that open with
;; `::: slide' or `::: styles'.

;;; Code:

(require 'compile)
(require 'cl-lib)
(require 'subr-x)

(defvar server-name)

(defgroup zoomdown nil "ZoomDown decks." :group 'text)

(defcustom zoomdown-command "zoomdown"
  "The zoomdown command of the ZoomDown app.
Left at \"zoomdown\", it is looked up on Emacs's own path, then where
the app's setup puts it: /usr/local/bin and ~/.local/bin, or the app's
folder on Windows. A graphical Emacs often starts without those folders
on its path. Set it to the command's full path to choose another."
  :type 'string)

(defun zoomdown--places ()
  "Where the ZoomDown app's setup puts the zoomdown command."
  (let ((local (getenv "LOCALAPPDATA")))
    (delq nil (list "/usr/local/bin/zoomdown"
                    (expand-file-name "~/.local/bin/zoomdown")
                    (and local (expand-file-name "Programs/ZoomDown/resources/app/desktop/bin/win/zoomdown.cmd" local))))))

(defun zoomdown--command ()
  "The command line prefix that runs zoomdown, see `zoomdown-command'."
  (if (not (equal zoomdown-command "zoomdown"))
      zoomdown-command
    (let ((found (or (executable-find "zoomdown")
                     (cl-find-if #'file-exists-p (zoomdown--places)))))
      (if found
          (shell-quote-argument found)
        (user-error "ZoomDown: no zoomdown command. Set it up in the ZoomDown app (Set Up the Command, Editors and AI Assistants), or set `zoomdown-command' to its full path")))))

(defcustom zoomdown-build-directory "build"
  "Folder, relative to the deck, where `zoomdown-build' writes the export."
  :type 'string)

(defcustom zoomdown-ctrl-alt-keys t
  "Whether deck buffers bind C-M-b, C-M-j and C-M-p to preview, jump, build.
These are the Ctrl+Alt+B, J and P of the other editor setups; in a deck
buffer they shadow `backward-sexp', `default-indent-new-line' and
`backward-list'."
  :type 'boolean)

(defcustom zoomdown-inverse-search t
  "Whether the app opens source lines in this Emacs (E, Shift+Cmd+click).
Starts the Emacs server when it is not running, so that emacsclient can
reach this session."
  :type 'boolean)

(defun zoomdown--emacsclient ()
  "The emacsclient that belongs to this Emacs, falling back to the one on the path."
  (or (cl-find-if #'file-executable-p
                  (list (expand-file-name "emacsclient" invocation-directory)
                        (expand-file-name "bin/emacsclient" invocation-directory)
                        (expand-file-name "../bin/emacsclient" invocation-directory)))
      (executable-find "emacsclient")
      "emacsclient"))

(defun zoomdown--editor-command ()
  "The `--editor' template with which the app opens a line here, or nil."
  (when zoomdown-inverse-search
    (require 'server)
    (unless (bound-and-true-p server-process) (server-start))
    (format "\"%s\" --no-wait %s +{line} {file}"
            (zoomdown--emacsclient)
            (if (bound-and-true-p server-use-tcp)
                (format "--server-file=%s" server-name)
              (format "--socket-name=%s" server-name)))))

(defconst zoomdown--container-kinds
  '("slide" "styles" "group" "element" "align" "grid" "stack" "columns" "column" "multicol" "graph" "timeline" "notes" "component" "slot")
  "The kinds of `:::' containers.")

(defconst zoomdown--container-regexp
  (concat "^[ \t]*\\(:::+\\)\\(?:[ \t]*\\(" (regexp-opt zoomdown--container-kinds) "\\)\\_>\\)?"
          "\\(?:[ \t]+\\([[:alpha:]][[:alnum:]_-]*\\)\\)?")
  "A container's line: its fence, its kind, and a component it defines or uses.")

(defconst zoomdown--directive-regexp "^[ \t]*\\(\\[\\[\\)\\([a-z][a-z-]*\\)\\(:\\)"
  "The start of a directive's line: its brackets, its name and the colon.")

(defconst zoomdown--attributes-regexp "\\({\\(?:[^{}\n]\\|{{[^{}\n]*}}\\)*}\\)[ \t]*$"
  "A block's attributes at the end of its line, a container's included.")

(defconst zoomdown--attribute-token
  (concat "\\(\"[^\"\n]*\"\\)"                          ; a quoted string
          "\\|\\(#[[:alpha:]_][[:alnum:]_.-]*\\)"       ; an id
          "\\|\\(\\.[[:alpha:]_][[:alnum:]_-]*\\)"      ; a class
          "\\|\\(->\\)"                                  ; an arrow
          "\\|\\_<\\([[:alpha:]][[:alnum:]_-]*\\)="      ; a key
          "\\|\\([-+]?[0-9]+\\(?:\\.[0-9]+\\)?\\)")     ; a number
  "One token of a list of attributes.")

(defconst zoomdown--attribute-faces
  '((1 font-lock-string-face prepend t)
    (2 font-lock-function-name-face prepend t)
    (3 font-lock-type-face prepend t)
    (4 font-lock-keyword-face prepend t)
    (5 font-lock-variable-name-face prepend t)
    (6 font-lock-constant-face prepend t))
  "The faces of the groups of `zoomdown--attribute-token'.
They go over the face of a heading or of emphasis, which they leave in place.")

(defun zoomdown--literal-p (pos)
  "Whether POS is in a listing, inline code or a formula: no line of the deck."
  (or (and (fboundp 'markdown-code-block-at-point-p) (markdown-code-block-at-point-p pos))
      (let ((faces (get-text-property pos 'face)))
        (unless (listp faces) (setq faces (list faces)))
        (cl-intersection faces '(markdown-pre-face markdown-code-face markdown-inline-code-face
                                 markdown-math-face)))))

(defun zoomdown--search (regexp limit)
  "Search for REGEXP up to LIMIT, passing over listings, code and formulas."
  (let (found)
    (while (and (not found) (re-search-forward regexp limit t))
      (unless (zoomdown--literal-p (match-beginning 0)) (setq found t)))
    found))

(defun zoomdown--match-container (limit)
  "Find a container's line up to LIMIT, for font-lock."
  (zoomdown--search zoomdown--container-regexp limit))

(defun zoomdown--match-directive (limit)
  "Find a directive's line up to LIMIT, for font-lock."
  (zoomdown--search zoomdown--directive-regexp limit))

(defun zoomdown--match-attributes (limit)
  "Find a block's attributes at the end of a line up to LIMIT, for font-lock."
  (zoomdown--search zoomdown--attributes-regexp limit))

;; The keywords come after markdown-mode's, as markdown-mode lays a heading's face over its
;; whole line: the dialect's faces replace (a fence, a directive) or come in front of (an
;; attribute) the face of a heading, of emphasis or of a line read as a table's row, the
;; same at any indentation and right after a line of text, as the deck reads them.
(defconst zoomdown-font-lock-keywords
  `((zoomdown--match-container
     (1 font-lock-preprocessor-face t) (2 font-lock-keyword-face t t)
     (3 font-lock-function-name-face t t))
    (zoomdown--match-directive
     (1 font-lock-preprocessor-face t) (2 font-lock-keyword-face t)
     (3 font-lock-preprocessor-face t)
     ;; The closing brackets, then the attributes, each from the directive's colon.
     ("\\(\\]\\]\\)[ \t]*$" (goto-char (match-end 0)) nil (1 font-lock-preprocessor-face t))
     (,zoomdown--attribute-token (goto-char (match-end 0)) nil ,@zoomdown--attribute-faces))
    (zoomdown--match-attributes
     (,zoomdown--attribute-token
      (progn (goto-char (match-beginning 1)) (match-end 1)) nil ,@zoomdown--attribute-faces)))
  "Highlighting for containers, directives and attributes.")

(defun zoomdown--deck-file ()
  "The deck to show or build: the buffer's file, its settings in its front matter."
  (or (buffer-file-name) (user-error "Save the deck to a file first")))

(defun zoomdown--run (buffer-name command)
  "Run COMMAND from the deck's directory in a compilation buffer BUFFER-NAME."
  (let ((default-directory (file-name-directory (zoomdown--deck-file))))
    (compilation-start command nil (lambda (_mode) buffer-name))))

(defun zoomdown--background (command done)
  "Run the shell COMMAND without a window, then call DONE.
DONE takes the command's exit status and its output."
  (let* ((buffer (generate-new-buffer " *zoomdown*"))
         (process (start-process-shell-command "zoomdown" buffer command)))
    (set-process-sentinel
     process
     (lambda (proc _event)
       (unless (process-live-p proc)
         (let ((output (with-current-buffer (process-buffer proc) (string-trim (buffer-string)))))
           (kill-buffer (process-buffer proc))
           (funcall done (process-exit-status proc) output)))))))

(defun zoomdown--report (status output &optional note)
  "Say how a command ended: OUTPUT's first line when STATUS is 0, else all of it.
NOTE, if given, follows a success."
  (message "ZoomDown: %s%s"
           (if (zerop status) (car (split-string output "\n")) output)
           (if (zerop status) (or note "") "")))

(defun zoomdown--unsaved ()
  "What a command says when the buffer has changes the app does not see yet."
  (if (buffer-modified-p) " (unsaved changes: the app shows the deck as last saved)" ""))

;;;###autoload
(defun zoomdown-preview ()
  "Show the current deck in the ZoomDown app, in a window of its own.
The app follows every save and keeps its position. With
`zoomdown-inverse-search', the app's E key and Shift+Cmd+click open
lines here."
  (interactive)
  (let ((deck (zoomdown--deck-file))
        (editor (zoomdown--editor-command))
        (note (zoomdown--unsaved)))
    (message "ZoomDown: showing %s…" (file-name-nondirectory deck))
    (zoomdown--background
     (format "%s open %s%s" (zoomdown--command) (shell-quote-argument deck)
             (if editor (format " --editor %s" (shell-quote-argument editor)) ""))
     (lambda (status output) (zoomdown--report status output note)))))

;;;###autoload
(defun zoomdown-jump ()
  "Show the stop of the current line in the ZoomDown app (forward search).
The app shows the deck as last saved; with unsaved changes the message says so."
  (interactive)
  (let ((file (or (buffer-file-name) (user-error "Save the deck to a file first")))
        (line (save-restriction (widen) (line-number-at-pos)))
        (note (zoomdown--unsaved)))
    (zoomdown--background
     (format "%s jump %s %d" (zoomdown--command) (shell-quote-argument file) line)
     (lambda (status output) (zoomdown--report status output note)))))

;;;###autoload
(defun zoomdown-build ()
  "Export the current deck as one self-contained HTML file.
The file goes into `zoomdown-build-directory'."
  (interactive)
  (zoomdown--run "*zoomdown build*"
                 (format "%s build %s -o %s --one-file" (zoomdown--command)
                         (shell-quote-argument (zoomdown--deck-file))
                         (shell-quote-argument zoomdown-build-directory))))

(defvar zoomdown-mode-map
  (let ((map (make-sparse-keymap)))
    (define-key map (kbd "C-c C-b") #'zoomdown-preview)
    (define-key map (kbd "C-c C-j") #'zoomdown-jump)
    (define-key map (kbd "C-c C-p") #'zoomdown-build)
    map)
  "Keymap of `zoomdown-mode'.")

(defun zoomdown--no-indented-code (function &rest arguments)
  "Call FUNCTION with ARGUMENTS, except in a ZoomDown deck.
A container's contents are read relative to its fence, so indentation makes no
code block in a deck: markdown-mode leaves its indented lines unmarked as
preformatted text, and highlights them as the Markdown they are."
  (unless (derived-mode-p 'zoomdown-mode) (apply function arguments)))

(with-eval-after-load 'markdown-mode
  (advice-add 'markdown-syntax-propertize-pre-blocks :around #'zoomdown--no-indented-code))

(defalias 'zoomdown--parent-mode (if (fboundp 'markdown-mode) 'markdown-mode 'text-mode))

;;;###autoload
(define-derived-mode zoomdown-mode zoomdown--parent-mode "ZoomDown"
  "Major mode for ZoomDown decks.
Markdown, plus containers, directives and the deck shown in the ZoomDown app."
  ;; Formulas, $…$ and $$…$$ as in the deck: a star or an underscore in one opens no emphasis,
  ;; which would run on over the lines that follow (markdown-mode's math, in this buffer only).
  (when (boundp 'markdown-enable-math) (setq-local markdown-enable-math t))
  (font-lock-add-keywords nil zoomdown-font-lock-keywords 'append)
  (when zoomdown-ctrl-alt-keys
    (let ((map (make-sparse-keymap)))
      (set-keymap-parent map zoomdown-mode-map)
      (define-key map (kbd "C-M-b") #'zoomdown-preview)
      (define-key map (kbd "C-M-j") #'zoomdown-jump)
      (define-key map (kbd "C-M-p") #'zoomdown-build)
      (use-local-map map))))

;;;###autoload
(add-to-list 'auto-mode-alist '("\\.zd\\'" . zoomdown-mode))

;;;###autoload
(add-to-list 'magic-mode-alist
             '("\\`\\(?:<!--[^z-a]*?-->[ \t\n]*\\)?:::[ \t]*\\(?:slide\\|styles\\)\\b" . zoomdown-mode))

(provide 'zoomdown)
;;; zoomdown.el ends here
