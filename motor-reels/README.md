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
   Depois propõe 5 histórias, escolhe a melhor e, se todas forem fracas, pesquisa de novo atrás de bastidores.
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

## Automação
1. Nos dias de `agenda_cron`, o motor pega o próximo tema não usado de `temas.json`. Se um tema falhar, tenta o seguinte (até 3).
2. Você recebe um e-mail com o link da página de aprovação, válido por 7 dias.
3. Na página: assista, abra as fontes, ajuste o texto e toque em **Publicar**, ou em **Descartar e fazer outro tema**.
4. Outro e-mail confirma quando entrar no ar.

Abrir o link nunca publica. Cada vídeo tem uma trava que impede publicação em dobro. Se a publicação falhar no meio, confira o perfil; para insistir, apague o arquivo `.trava` daquele vídeo no S3 e o campo `decisao` do JSON.
O link dá acesso à aprovação: não encaminhe o e-mail.

`publicacao = "automatica"` publica sem revisão. Não recomendado.

## Cenas
| tipo | mostra | campos |
|---|---|---|
| `mapa` | mapa real, com rota ou ondas | `pontos` (lat, lon), `rota`, `veiculo`, `ondas`, `titulo` |
| `objeto` | ilustração que se ativa na palavra-chave | `objeto` ou `svg`, `destaque`, `apoio` |
| `numero` | contador com globo ou objeto | `valor`, `sufixo`, `visual`, `voltas` |
| `linha` | linha do tempo | `eventos` (2 a 4) |
| `carimbo` | risca uma ideia e carimba outra | `antes`, `depois` |

### Estilo Arquivo (fotos reais)
Use `"estilo": "arquivo"` no roteiro; veja `exemplos/14bis.json`. O ano rola no topo durante todo o vídeo, então cada cena leva `ano`. Paletas: aurora, vinho, madrugada. Fundos: campo, mar, cidade, estrelas.
| tipo | mostra | campos |
|---|---|---|
| `foto` | foto colada, com câmera que passeia e anotação à mão | `foto.arquivo`, `credito`, `licenca`, `fonte`; opcionais `corte`, `de`, `para`, `zoom`, `nota` com `seta` e `nota_em`; posições de 0 a 1 |
| `globo` | viagem entre dois pontos | `pontos`, `veiculo` |
| `painel` | letreiro que gira e revela | `linhas` (1 a 3, até 12 letras), `festa` |

### Finais conforme o tom
Todo roteiro leva `tom`, e o código barra combinações erradas.
| tom | finais possíveis |
|---|---|
| `conquista` | painel (com confete opcional), manchete, retrato, carimbo |
| `virada` | manchete, carimbo, retrato, painel |
| `curiosidade` | carimbo, manchete, retrato, painel |
| `tragedia` | só memoria: fundo escuro, uma vela, trilha lenta |

`painel` e `retrato` só existem no estilo Arquivo. `manchete` e `memoria` servem aos dois. Na Lambda, o motor evita repetir o final do vídeo anterior.

Só aceita domínio público, CC0 e CC BY. As fotos ficam na pasta do roteiro. 
**Escolha automática.** A partir de um tema, o motor procura fotos nos artigos da Wikipédia e no Wikimedia Commons. O código descarta tudo que não tenha licença aceita na ficha; a IA avalia as que sobram. Com 3 ou mais fotos boas, o vídeo sai no estilo Arquivo; senão, em pergaminho. Crédito, autor, licença e data vêm sempre da ficha. As fotos ficam em `video.mp4.fotos/`. Com `--mesmo-dossie` ele refaz fotos e roteiro sem pagar outra pesquisa. Force com `--arquivo` ou `--pergaminho`, ou com `ESTILO` na Lambda.

A ficha do acervo pode estar errada. Abra o link de cada foto antes de aprovar, principalmente as de 1930 em diante.

Paletas do estilo pergaminho: pergaminho, mar, floresta, noite, brasa.
Objetos: vulcao, navio, arvore, castelo, coroa, espada, livro, moeda, foguete, ampulheta, canhao, muro, templo, aviao, trem, documento, microfone, lua. Para outro, passe `svg` (quadrado, sem links externos) no roteiro ou desenhe em `src/palco/palco.js`.
`palavra_gatilho` é a palavra da narração em que a virada visual acontece.

## Ajustes por variável de ambiente
`POLLY_VOZ` (Thiago, Camila, Vitoria), `OPENAI_MODELO`, `GRAPH_VERSAO`, `INTERVALO_DIAS`, `TENTATIVAS`, `CHAPEU`, `MARCA` (marca d'água; vazio desliga), `PUBLICACAO`. Os temas da fila ficam em `temas.json`. Escreva temas específicos, com pessoa e episódio: "O roubo da Mona Lisa por Vincenzo Peruggia" rende muito mais que "A história do Louvre".

Testes: `npm test`.
