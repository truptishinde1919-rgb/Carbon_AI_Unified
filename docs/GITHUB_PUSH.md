# Push to GitHub from Windows / VS Code

## One-time setup
```powershell
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

## 1. Create the empty repo
github.com > New repository > name `carbon-ai` > do NOT add README/.gitignore/license > Create.

## 2. Push from the project folder (VS Code terminal)
```powershell
git init
git branch -M main
git add .
git status            # check: no node_modules, no .env, no .venv listed
git commit -m "feat: initial Carbon AI (client, server, ML service)"
git remote add origin https://github.com/YOUR-USERNAME/carbon-ai.git
git push -u origin main
```
When asked to sign in, use the browser prompt. If password auth fails, create a Personal Access Token
(GitHub > Settings > Developer settings > Tokens) and use it as the password.

## Using the VS Code UI instead
Source Control icon (Ctrl+Shift+G) > Initialize Repository > type a message > Commit > Publish Branch.

## Daily workflow
```powershell
git checkout -b feature/charts
git add .
git commit -m "feat: add monthly chart"
git push -u origin feature/charts     # then open a Pull Request on GitHub
```

## Never commit secrets
`.env` is in `.gitignore`; only `.env.example` is committed. If a key leaks, rotate it immediately.
