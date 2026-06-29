# WorkMatch MVP

Aplicacao full stack com API REST, PostgreSQL e Docker.

## Rodar

```bash
docker compose up --build
```

Acesse:

```text
http://localhost:3000
```

Contas de teste:

- Cliente: `cliente@workmatch.com` / `123456`
- Prestador: `prestador@workmatch.com` / `123456`

## Funcionalidades

- Cadastro e login com JWT.
- Perfis de cliente e prestador.
- Prestador cria, edita e arquiva servicos.
- Cliente busca servicos e solicita contratacao.
- Prestador aceita, recusa ou conclui solicitacoes.
- Cliente avalia servicos concluidos com 1 a 5 estrelas.
