# Modelo de domínio (diagrama de classes UML)

Baseado no documento de levantamento de requisitos (issue #15), seção "Modelo de domínio", e nos requisitos RF01 a RF16 e RNF05 a RNF08. Substitui o modelo do app atual, que trata cada roda isolada.

O cálculo olha o trem inteiro, nunca a roda isolada. A ordem do cadastro é Trem, Carro, Truque, Eixo, Roda; o truque entra porque o manual tem limites por truque.

```mermaid
classDiagram
direction TB

class Trem {
  +String id
  +String identificacao
  +SituacaoTrem situacao
  +List~Carro~ carros
  +Perfil perfilEmUso
}
class Carro {
  +int posicao
  +List~Truque~ truques
}
class Truque {
  +String posicao
  +List~Eixo~ eixos
}
class Eixo {
  +int posicao
  +TipoEixo tipo
  +String rodaEsquerdaId
  +String rodaDireitaId
}
class Roda {
  +String id
  +String identificador
  +BigDecimal diametroAtual
  +LocalDate emUsoDesde
}
class Medicao {
  +String id
  +LocalDate data
  +BigDecimal diametro
  +BigDecimal sh
  +BigDecimal sd
  +BigDecimal qr
  +PerfilMedido perfilMiniprof
  +OrigemMedicao origem
  +Usuario registradaPor
}
class PerfilMedido {
  +String arquivoOrigem
  +List~Ponto~ pontos
}
class VersaoParametros {
  +int numero
  +Instant criadaEm
  +List~Limite~ limites
  +List~Perfil~ perfis
}
class Limite {
  +String codigo
  +String descricao
  +BigDecimal valorNominal
  +BigDecimal valorLimite
  +String fonteNoManual
}
class Perfil {
  +int numero
  +Geometria geometria
  +boolean economico
}
class Calculo {
  +String id
  +Instant calculadoEm
  +String versaoRegra
  +EntradasCalculo entradas
  +Perfil recomendado
}
class ResultadoPerfil {
  +Perfil perfil
  +boolean viavel
  +BigDecimal custo
  +BigDecimal menorDiametroDepois
}
class Bloqueio {
  +String rodaId
  +String motivo
}
class EscolhaPerfil {
  +Perfil escolhido
  +String motivo
  +Instant escolhidoEm
  +Usuario escolhidaPor
}
class Usinagem {
  +String id
  +LocalDate data
  +Usuario registradaPor
}
class UsinagemRoda {
  +String rodaId
  +Perfil perfilAplicado
  +BigDecimal diametroAntes
  +BigDecimal diametroDepois
  +BigDecimal shDepois
  +BigDecimal sdDepois
  +BigDecimal qrDepois
  +boolean rodaNova
}
class Importacao {
  +TipoArquivo tipo
  +String nomeArquivo
  +Instant em
  +int linhasImportadas
  +List~ErroLinha~ erros
}
class Usuario {
  +String login
  +String nome
}

class SituacaoTrem {
  <<enumeration>>
  AGUARDANDO_MEDICAO
  PRONTO_PARA_CALCULO
  PERFIL_ESCOLHIDO
  USINADO
}
class TipoEixo {
  <<enumeration>>
  MOTOR
  REBOQUE
}
class OrigemMedicao {
  <<enumeration>>
  DIGITACAO
  MINIPROF
  PLANILHA
}
class TipoArquivo {
  <<enumeration>>
  PLANILHA_RODAS
  FTT
  MINIPROF
  DADOS_EXPORTADOS
}

Trem "1" *-- "1..*" Carro : compõe
Carro "1" *-- "1..*" Truque : compõe
Truque "1" *-- "1..*" Eixo : compõe
Eixo "1" o-- "2" Roda : esquerda e direita
Roda "1" <-- "0..*" Medicao : mede
Medicao "1" *-- "0..1" PerfilMedido

VersaoParametros "1" *-- "1..*" Limite
VersaoParametros "1" *-- "4" Perfil

Calculo "0..*" --> "1" Trem : para
Calculo "0..*" --> "1" VersaoParametros : usou
Calculo "1" --> "32" Medicao : entradas
Calculo "1" *-- "4" ResultadoPerfil : ranking
ResultadoPerfil "1" *-- "0..*" Bloqueio : rodas que bloqueiam
Calculo "1" -- "0..1" EscolhaPerfil : decisão da coordenação

Usinagem "0..*" --> "1" Trem
Usinagem "0..1" --> "1" EscolhaPerfil : executa
Usinagem "1" *-- "32" UsinagemRoda
UsinagemRoda "0..*" --> "1" Roda

Importacao "1" --> "0..*" Medicao : gerou
```

## De onde vem cada parte

| Classe | Requisitos | Origem no documento |
|---|---|---|
| Trem, Carro, Truque, Eixo | RF01 | Tabela "Modelo de domínio" (E, G, M) |
| Roda | RF02, RF08 | Identificador individual; posição; diâmetro atual (Q, E, M) |
| Medicao, PerfilMedido | RF04, RF05, RNF05 | Diâmetro, Sh, Sd, Qr e dados do Miniprof por data (E, M) |
| VersaoParametros, Limite, Perfil | RF14, RF16, RNF07 | Limites com valor nominal, limite e fonte; perfis 1 a 4, com geometria e se é econômico (M) |
| Calculo, ResultadoPerfil, Bloqueio | RF06, RF07, RF09, RNF06 | Esquema de cálculo proposto: simular os 4 perfis, descartar inviáveis, ranking por custo, rodas que bloqueiam |
| EscolhaPerfil | RF10 | Perfil escolhido pela coordenação, que pode diferir da recomendação (Q) |
| Usinagem, UsinagemRoda | RF11, RF13 | Data, perfil aplicado, diâmetros antes e depois; medidas do flange depois (M) |
| Importacao | RF03, RF05, RF15 | Planilha de rodas, FTT, Miniprof e arquivos exportados |
| Usuario | RNF08 | Acesso só da coordenação; modelo de autenticação a definir (#31). Quem registra vem do login, nunca do corpo da requisição |

O histórico por roda e por trem (RF12) não é uma classe: sai das medições, cálculos e usinagens em ordem de data.

## Regras que o diagrama não mostra

- O trem tem exatamente 32 rodas, cada uma numa posição só, e nenhuma roda em dois eixos.
- Uma medição nova não apaga a anterior.
- O eixo é usinado inteiro: numa usinagem, as duas rodas de um eixo aparecem juntas, com o mesmo perfil (exceto rodas novas com perfil econômico, regra em aberto).
- Um cálculo guarda as entradas e a versão dos parâmetros usadas; mudar um limite cria uma `VersaoParametros` nova e não altera cálculos antigos.
- Medidas em mm com precisão mínima de 0,01 mm, por isso `BigDecimal`.

## Em aberto (não inventar; ver #33)

- **Composição do trem:** o documento fixa 32 rodas, mas não quantos carros, truques e eixos. As telas propostas supõem 4 carros × 2 truques × 2 eixos × 2 rodas; por isso o diagrama usa `1..*` nesses níveis.
- **`custo`:** a métrica (material removido ou outra) ainda não foi definida.
- **`Geometria` e `Ponto`:** dependem do formato dos perfis no manual e do arquivo do Miniprof.
- **Diferença entre carros vizinhos e no trem:** é um `Limite` ainda sem valor.
- **Ovalação, curvatura, conicidade e plano:** se entrarem no cálculo, viram atributos de `Medicao` e novos `Limite`.

## Como guardar no MongoDB (sugestão)

Premissa da issue #16: MongoDB.

- **`trens`:** um documento por trem, com carros, truques e eixos embutidos. Cada eixo guarda só os ids das duas rodas, porque a roda tem histórico próprio e pode ser trocada.
- **`rodas`:** um documento por roda, com o diâmetro atual.
- **`medicoes`, `calculos`, `usinagens`:** um documento por evento, com o id do trem ou da roda. O cálculo embute o ranking, os bloqueios e a escolha; a usinagem embute as 32 linhas.
- **`parametros`:** uma versão por documento, com limites e perfis embutidos.
- **`importacoes`, `usuarios`:** um documento por item.

## Diferenças em relação ao PR #18

O PR #18 (fechado sem merge) modelou o trem como `Tue`, com `Carro`, `Truque`, `Eixo` e `RodaNoEixo` embutidos, e um `UsinagemTue` por lote. Este modelo mantém essa hierarquia e acrescenta o que o documento pede e o PR não tinha:

- `Roda` com identidade própria e histórico, em vez de só embutida no eixo;
- `Medicao` separada da usinagem, por data;
- `VersaoParametros` para limites e perfis configuráveis e versionados;
- `Calculo` com ranking, bloqueios e a escolha da coordenação.
