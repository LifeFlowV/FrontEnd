# Como rodar a versão de teste do Cronograna

Esta é a branch `claude/versao-de-teste`: tudo reunido, **sem merge na `main`** e sem tocar no site no ar.

> Não use as prévias da Vercel das outras branches para testar: elas falam com o servidor e o banco de produção.
> A prévia desta branch é a exceção, porque é montada em modo demonstração.

## 1. Só ver o app (precisa do Node.js 22.12 ou mais novo)

```bash
git clone -b claude/versao-de-teste https://github.com/LifeFlowV/FrontEnd.git
cd FrontEnd
npm install
npm run demo
```

Abre no navegador com dados fictícios, guardados só nesse navegador. Não precisa de servidor nem de banco.
Para começar de novo, apague os dados do site no navegador.

## 2. Versão completa, com servidor e banco no seu computador (precisa do Docker Desktop)

Baixe os dois repositórios na mesma pasta:

```bash
git clone -b claude/versao-de-teste https://github.com/LifeFlowV/BackEnd.git
git clone -b claude/versao-de-teste https://github.com/LifeFlowV/FrontEnd.git
cd BackEnd
docker compose -f docker-compose.teste.yml up --build
```

A primeira vez demora alguns minutos. Quando aparecer `Started LifeFlowApplication`, abra <http://localhost:5173> e crie uma conta.

- O banco é local e separado do de produção.
- "Esqueci minha senha": o link não é enviado por e-mail, ele aparece no terminal.
- Para parar: `Ctrl+C`. Para apagar os dados de teste: `docker compose -f docker-compose.teste.yml down -v`.

## 3. No celular (Android)

Há dois tipos de APK:

- **Demonstração** (`Cronograna.apk`): dados fictícios no próprio aparelho. Não entra em conta nenhuma.
- **Conta real** (`Cronograna-conta-real.apk`): abre o site publicado, com a sua conta e os seus dados. Precisa de internet.
  O Google Agenda é conectado pelo site, no navegador; depois de conectado, sincroniza também no app.

Para gerar: veja `mobile/android/build.sh`.

## Testes de navegador

Com o backend no ar em http://localhost:8080 (banco descartável, porque os testes criam contas):

```
npx playwright install chromium   # só na primeira vez
npm run e2e
```

No GitHub eles rodam no CI do BackEnd, que baixa este repositório na branch de mesmo nome (ou na main).
