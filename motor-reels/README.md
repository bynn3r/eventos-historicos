# Motor de Reels: Eventos Históricos

Recebe um tema e devolve um Reels pronto (1080x1920, 30 qps): roteiro, narração, cenas animadas, legenda palavra por palavra, trilha e publicação.

    tema → pesquisa na web → roteiro → revisão → voz e tempos (Polly) → cenas (Chromium) → áudio + vídeo (ffmpeg) → S3 → aprovação → Instagram

## Ver funcionando no seu computador
Precisa de Node 22, Google Chrome e credenciais da AWS com acesso à Polly.

    npm install
    export AWS_REGION=us-east-1
    export CHROME_PATH="/caminho/do/chrome"
    node src/cli.js exemplos/krakatoa.json video.mp4

Com a OpenAI, a partir de um tema:

    export OPENAI_API_KEY=...
    node src/cli.js --tema "A queda de Constantinopla em 1453" video.mp4

Ficam gravados `video.mp4.roteiro.json` e `video.mp4.dossie.txt` (fatos e fontes). Para ver só o roteiro, sem gerar vídeo, acrescente `--so-roteiro`. Edite o JSON e rode `node src/cli.js video.mp4.roteiro.json video.mp4` para ajustar.

### Como o roteiro é controlado
1. A IA pesquisa na web e monta um dossiê com fontes.
2. Escreve usando só o dossiê, e um segundo passo edita o texto para prender a atenção.
3. Regras em código barram: objeto que não aparece na narração, data fora de ordem, fonte fora do dossiê, frase incompleta, texto de instrução na tela.
4. Outra pesquisa, que não vê o dossiê, confirma cada fato. Errado ou incerto, volta para correção.
5. Uma última chamada revisa fatos, português e coerência. Reprovou, volta para correção; só a cena reprovada muda. Depois de 5 rodadas sem aprovação, nenhum vídeo é feito e o rascunho fica salvo; retome com `--continuar`, sem pagar outra pesquisa.

Isso reduz erros, mas não os elimina. Confira os fatos antes de aprovar.

Roteiros editados à mão passam pelas regras do passo 3, mas não pela nova pesquisa: se mudar um fato, confira você mesmo.

## Colocar na AWS
1. Guarde a chave da OpenAI no SSM como SecureString `eventos-historicos-openai-api-key`.
2. Crie o repositório: em `infra/`, `terraform init` e `terraform apply -target=aws_ecr_repository.motor` (informe `ig_user_id` e `imagem_tag`, por exemplo `v1`).
3. Entre no ECR e envie a imagem, na raiz do projeto:

       docker build --platform linux/amd64 --provenance=false -t REPO:v1 .
       docker push REPO:v1

4. `terraform apply` completo. O bucket e o token do Instagram que já existem são reaproveitados.
5. Desative o agendamento da Lambda de Reels antiga para não publicar em dobro.

## Aprovar e publicar
O padrão é `publicacao = "manual"`: aos domingos, às 18h, o motor grava uma prévia no S3 (`motor/`) e registra no log o identificador e a lista de fatos a conferir. Para publicar:

    aws lambda invoke --function-name eventos-historicos-motor-reels --cli-read-timeout 900 \
      --cli-binary-format raw-in-base64-out --payload '{"aprovar":"motor/ID"}' saida.json

Com `publicacao = "automatica"`, ele publica sem revisão.

## Cenas
| tipo | mostra | campos |
|---|---|---|
| `mapa` | mapa real, com rota ou ondas | `pontos` (lat, lon), `rota`, `veiculo`, `ondas`, `titulo` |
| `objeto` | ilustração que se ativa na palavra-chave | `objeto` ou `svg`, `destaque`, `apoio` |
| `numero` | contador com globo ou objeto | `valor`, `sufixo`, `visual`, `voltas` |
| `linha` | linha do tempo | `eventos` (2 a 4) |
| `carimbo` | risca uma ideia e carimba outra | `antes`, `depois` |

Paletas: pergaminho, mar, floresta, noite, brasa.
Objetos: vulcao, navio, arvore, castelo, coroa, espada, livro, moeda, foguete, ampulheta, canhao, muro, templo, aviao, trem, documento, microfone. Para outro, passe `svg` (quadrado, sem links externos) no roteiro ou desenhe em `src/palco/palco.js`.
`palavra_gatilho` é a palavra da narração em que a virada visual acontece.

## Ajustes por variável de ambiente
`POLLY_VOZ` (Thiago, Camila, Vitoria), `OPENAI_MODELO`, `GRAPH_VERSAO`, `INTERVALO_DIAS`, `TENTATIVAS`, `CHAPEU`, `PUBLICACAO`. Os temas da fila ficam em `temas.json`.

Testes: `npm test`.
