# Past Forever for VS Code

Syntax highlighting for [Past Forever](https://github.com/connabyss/past-forever), the language where a loop can run forever and the program carries on afterward.

![Past Forever highlighted in VS Code's default dark and light themes](https://raw.githubusercontent.com/connabyss/past-forever/main/editors/vscode/media/highlighting.png)

Save a program as `name.forever` and it lights up: `forever:`, `repeat`, `if`, `show`, `why`, `hunt`, `count`, the word tests (`ends in`, `is a palindrome`, `even`, `odd`), the built-ins (`backwards( )`, `digitsum( )`, `length( )`), numbers and comments (`#` or `--`). Typing a line that ends in `:` indents the next one. Older `.txt` programs work too: pick **Past Forever** from the language list in the bottom-right corner.

Run a program with nothing to install but Node 18+:

```
npx past-forever own_square.forever --why
```

Or try it in the browser: [the playground](https://connabyss.github.io/past-forever/).
