# Prolithica OS (published build)

This folder is a **build output** of [PROLITHICA/prolithicaos](https://github.com/PROLITHICA/prolithicaos),
served at https://www.prolithica.com/system/. Do not edit these files by hand.

It lives here because the website deploys from a branch, which keeps working while
GitHub Actions (the internal system's own deploy) is unavailable. To update it, build
the internal system's `system-path` branch and replace this folder:

    cd frontend
    PROLITHICA_API_ORIGIN=https://prolithica-api.onrender.com node scripts/build-pages.mjs
    # copy dist/frontend/browser/* here, except 404.html and .nojekyll

Unknown `/system/<route>` addresses (deep links such as /system/login or a set-password
link) are answered by the website's root `404.html`, which forwards them to
`/system/?p=<route>`; the app restores the real address before routing.
