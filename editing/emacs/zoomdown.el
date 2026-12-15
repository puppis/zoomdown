;;; zoomdown.el --- Edit ZoomDown decks with live preview and export  -*- lexical-binding: t; -*-

;; Keywords: multimedia, outlines
;; Package-Requires: ((emacs "27.1"))

;;; Commentary:

;; `zoomdown-mode' derives from `markdown-mode' when it is installed (plain
;; `text-mode' otherwise) and adds:
;;
;;   C-c C-b   zoomdown-preview   show the deck in the ZoomDown app (the browser without it)
;;   C-c C-j   zoomdown-jump      show the stop of the current line in the preview
;;   C-c C-p   zoomdown-build     export one self-contained HTML file
;;   C-c C-k   zoomdown-stop      stop the browser preview's server
;;
;; The same three commands are also on C-M-b, C-M-j and C-M-p (Ctrl+Alt+B, J, P), the keys
;; of the other editor setups, in deck buffers only; `zoomdown-ctrl-alt-keys' turns that off.
;;
;; plus highlighting of slide containers, directives and attributes. Nothing here
;; saves the deck: the preview follows when you save it yourself. The preview is
;; started with an editor command for the inverse search: E, or Shift+Cmd+click on an
;; element, in the preview brings Emacs to the source line (through the Emacs
;; server, started if needed; see `zoomdown-inverse-search').
;;
;; Install: (add-to-list 'load-path "/path/to/ZoomDown/editing/emacs")
;;          (require 'zoomdown)
;; Decks (.zd files) use the mode automatically, and so do files that open with
;; `::: slide' or `::: styles'.

;;; Code:

(require 'compile)
(require 'cl-lib)

(defgroup zoomdown nil "ZoomDown decks." :group 'text)

(defcustom zoomdown-command "zoomdown"
  "The zoomdown command: the global binary, or e.g. \"node /path/to/bin/zoomdown.mjs\".
Left at \"zoomdown\", the command is looked up on Emacs's own path, then in the
ZoomDown checkout this file belongs to (its bin/zoomdown.mjs run with node), then
on the path of your login shell, which a graphical Emacs often does not inherit."
  :type 'string)

(defconst zoomdown--directory
  (file-name-directory (or load-file-name (bound-and-true-p byte-compile-current-file) buffer-file-name ""))
  "The folder this file was loaded from, to find the checkout's own command line.")

(defvar zoomdown--resolved nil "The command line found by `zoomdown--command', cached.")

(defun zoomdown--login-shell-which (program)
  "PROGRAM's full path according to the user's login shell, or nil.
Reads the shell's startup files, where nvm and npm usually add their folders to PATH."
  (let* ((shell (or (getenv "SHELL") "/bin/sh"))
         (output (ignore-errors
                   (with-temp-buffer
                     (call-process shell nil t nil "-lic" (format "command -v %s" (shell-quote-argument program)))
                     (buffer-string))))
         (candidates (and output (reverse (split-string output "\n" t)))))
    (cl-find-if (lambda (line) (and (file-name-absolute-p line) (file-executable-p line))) candidates)))

(defun zoomdown--command ()
  "The command line prefix that runs zoomdown, see `zoomdown-command'."
  (or (and (not (equal zoomdown-command "zoomdown")) zoomdown-command)
      zoomdown--resolved
      (setq zoomdown--resolved
            (let ((global (executable-find "zoomdown")))
              (cond
               (global (shell-quote-argument global))
               ((let* ((cli (expand-file-name "../../bin/zoomdown.mjs" zoomdown--directory))
                       (node (and (file-exists-p cli)
                                  (or (executable-find "node") (zoomdown--login-shell-which "node")))))
                  (and node (format "%s %s" (shell-quote-argument node) (shell-quote-argument cli)))))
               ((let ((found (zoomdown--login-shell-which "zoomdown")))
                  (and found (shell-quote-argument found))))
               (t (user-error "Cannot find the zoomdown command: run `npm link' in the ZoomDown checkout, or set `zoomdown-command' to e.g. \"node /path/to/ZoomDown/bin/zoomdown.mjs\"")))))))

(defcustom zoomdown-build-directory "build"
  "Folder, relative to the deck, where `zoomdown-build' writes the export."
  :type 'string)

(defcustom zoomdown-ctrl-alt-keys t
  "Whether deck buffers also bind C-M-b, C-M-j and C-M-p to preview, jump and build.
These are the Ctrl+Alt+B, J and P of the other editor setups; in a deck buffer they shadow
`backward-sexp', `default-indent-new-line' and `backward-list'."
  :type 'boolean)

(defcustom zoomdown-inverse-search t
  "Whether the preview opens source lines in this Emacs (E or Shift+Cmd+click in the player).
Starts the Emacs server when it is not running, so that emacsclient can reach this session."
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
  "The `--editor' template through which the preview opens a line in this Emacs, or nil."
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
  "A container's line: its fence, its kind, and the name of a component it defines or uses.")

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
  "The faces of the groups of `zoomdown--attribute-token', over the face of a heading or
of emphasis, which they leave in place.")

(defun zoomdown--literal-p (pos)
  "Whether POS is in a listing, inline code or a formula, whose text is no deck's line."
  (or (and (fboundp 'markdown-code-block-at-point-p) (markdown-code-block-at-point-p pos))
      (let ((faces (get-text-property pos 'face)))
        (unless (listp faces) (setq faces (list faces)))
        (cl-intersection faces '(markdown-pre-face markdown-code-face markdown-inline-code-face
                                 markdown-math-face)))))

(defun zoomdown--search (regexp limit)
  "Search for REGEXP up to LIMIT, passing over listings, inline code and formulas."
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
  "The deck to serve or build: the buffer's Markdown file, its settings in its front matter."
  (or (buffer-file-name) (user-error "Save the deck to a file first")))

(defun zoomdown--run (buffer-name command)
  "Run COMMAND from the deck's directory in a compilation buffer named BUFFER-NAME."
  (let ((default-directory (file-name-directory (zoomdown--deck-file))))
    (compilation-start command nil (lambda (_mode) buffer-name))))

;;;###autoload
(defun zoomdown-preview ()
  "Show the current deck in the ZoomDown app, or without the app serve it in the browser.
The preview follows every save and keeps its position. With `zoomdown-inverse-search', the
player's E key and Shift+Cmd+click open lines here."
  (interactive)
  (let ((editor (zoomdown--editor-command)))
    (zoomdown--run "*zoomdown preview*"
                   (format "%s open %s%s" (zoomdown--command) (shell-quote-argument (zoomdown--deck-file))
                           (if editor (format " --editor %s" (shell-quote-argument editor)) "")))))

;;;###autoload
(defun zoomdown-jump ()
  "Show the stop of the current line in the preview (forward search).
The deck must be shown by `zoomdown-preview', `zoomdown open' or `zoomdown serve', which show it as
last saved; with unsaved changes the message says so."
  (interactive)
  (let ((file (or (buffer-file-name) (user-error "Save the deck to a file first")))
        (line (save-restriction (widen) (line-number-at-pos)))
        (note (if (buffer-modified-p) " (unsaved changes: the preview shows the deck as last saved)" "")))
    (let ((process (start-process-shell-command
                    "zoomdown-jump" " *zoomdown jump*"
                    (format "%s jump %s %d" (zoomdown--command) (shell-quote-argument file) line))))
      (set-process-sentinel
       process
       (lambda (proc _event)
         (unless (process-live-p proc)
           (if (zerop (process-exit-status proc))
               (message "ZoomDown: line %d sent to the preview%s" line note)
             (message "ZoomDown: %s" (string-trim (with-current-buffer (process-buffer proc) (buffer-string))))))
         (when (buffer-live-p (process-buffer proc))
           (with-current-buffer (process-buffer proc) (erase-buffer))))))))

;;;###autoload
(defun zoomdown-build ()
  "Export the current deck as one self-contained HTML file in `zoomdown-build-directory'."
  (interactive)
  (zoomdown--run "*zoomdown build*"
                 (format "%s build %s -o %s --one-file" (zoomdown--command)
                         (shell-quote-argument (zoomdown--deck-file))
                         (shell-quote-argument zoomdown-build-directory))))

(defun zoomdown-stop ()
  "Stop the server of a browser preview started by `zoomdown-preview'.
A deck shown in the ZoomDown app stays there until you close it."
  (interactive)
  (let ((buffer (get-buffer "*zoomdown preview*")))
    (if (and buffer (get-buffer-process buffer))
        (interrupt-process (get-buffer-process buffer))
      (message "No preview server is running"))))

(defvar zoomdown-mode-map
  (let ((map (make-sparse-keymap)))
    (define-key map (kbd "C-c C-b") #'zoomdown-preview)
    (define-key map (kbd "C-c C-j") #'zoomdown-jump)
    (define-key map (kbd "C-c C-p") #'zoomdown-build)
    (define-key map (kbd "C-c C-k") #'zoomdown-stop)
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
  "Major mode for ZoomDown decks: Markdown plus containers, directives and a live preview."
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
