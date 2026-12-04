<div align="center">

# 🏃 Sistema de Mapeamento de Corrida de Rua Ponderando Segmentos

**Modelagem de Percursos GPX em Grafos Direcionados Ponderados e Prescrição de Ritmo Baseada no Custo Metabólico de Minetti**

[![Render Static Site](https://img.shields.io/badge/App_Online-pacerecomm.onrender.com-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://pacerecomm.onrender.com)
[![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla_ES6-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](#-aplicação-web-render)
[![Python Legado](https://img.shields.io/badge/Python-Legado_(Streamlit)-3776AB?style=for-the-badge&logo=python&logoColor=white)](#-versão-legada-python--streamlit)
[![NetworkX](https://img.shields.io/badge/NetworkX-Graph_Theory-2b8cbe?style=for-the-badge)](https://networkx.org/)
[![Zenodo](https://img.shields.io/badge/Dataset_DOI-10.5281%2Fzenodo.23809922-004b87?style=for-the-badge)](https://doi.org/10.5281/zenodo.23809922)

[Sobre o Projeto](#-sobre-o-projeto) •
[Aplicação Web (Render)](#-aplicação-web-render) •
[Fluxo Algorítmico](#-arquitetura-e-fluxo-algorítmico) •
[Modelagem Matemática](#-modelagem-matemática-e-regras-de-prescrição) •
[Complexidade](#-complexidade-e-escalabilidade) •
[Resultados](#-resultados-rota-corrida-viveza) •
[Referências](#-referências-científicas)

</div>

---

## 📌 Identificação Acadêmica

| Campo | Descrição |
| :--- | :--- |
| **Artigo Científico** | *Sistema de Mapeamento de Corrida de Rua Ponderando Segmentos* |
| **Instituição** | Centro Federal de Educação Tecnológica de Minas Gerais (CEFET-MG) — Campus V (Divinópolis) |
| **Disciplina** | Estruturas em Árvores e Teoria dos Grafos |
| **Autores** | **Felipe Silva** (`felipe.silva@aluno.cefetmg.br`) & **Prof. Michel Pires da Silva** (`michel@cefetmg.br`) |
| **Aplicação Online** | [https://pacerecomm.onrender.com](https://pacerecomm.onrender.com) (`web/` — HTML, CSS e JavaScript puro no Render) |
| **Dataset Oficial** | [Zenodo — DOI: 10.5281/zenodo.23809922](https://doi.org/10.5281/zenodo.23809922) |
| **Repositório** | [https://github.com/Felipe0132/Mapping-Route-Street-Run](https://github.com/Felipe0132/Mapping-Route-Street-Run) |

---

## 🎯 Sobre o Projeto

No planejamento de corridas de rua, a divisão tradicional do ritmo (*pace*, em `min/km`) por quilômetros fechados ou frações fixas da distância funciona bem em percursos planos, mas perde precisão quando o trajeto apresenta variações de relevo. Manter a mesma velocidade em subidas e descidas exige esforços fisiológicos muito distintos.

Enquanto o **GAP (*Grade Adjusted Pace*)** tradicional converte o *pace* realizado em uma inclinação qualquer para o ritmo equivalente em terreno plano, este projeto aplica a **operação inversa para o planejamento pré-prova**: a partir de um *pace* base informado para o plano, o sistema mapeia a rota GPX como um **grafo direcionado ponderado** $G = (V, E)$, agrupa o percurso em segmentos topográficos inteligentes e prescreve o *pace* ideal para cada trecho.

### Principais Funcionalidades
- **Extração, validação e filtragem GPX:** Leitura sequencial das tags `<trk>`, `<trkseg>` e `<trkpt>` (latitude, longitude e elevação `<ele>`) com remoção de pontos consecutivos duplicados e tratamento de exceção para arquivos fora do padrão da `Corrida_Viveza.gpx`.
- **Modelagem em grafo direcionado (`NetworkX`):** Representação compacta em que os vértices demarcam fronteiras topográficas e as arestas acumulam distância horizontal, altimetria, quilometragem de referência (`km_ref`), classe de relevo e fator de esforço.
- **Cálculo metabólico e biomecânico:** Ajuste de ritmo baseado no polinômio de 5ª ordem de **Minetti et al. (2002)**, combinado a regras de aquecimento (+5%), progressão em planos (>14% da rota com trava intermediária em 0,95), sprint final (multiplicador 0,97) e trava de segurança biomecânica em descidas (-2%).
- **Visualização e exportação completa (`output.zip`):** Mapa interativo Folium/Leaflet, curva de pace vs. perfil altimétrico (Altair e Matplotlib), diagrama topológico do grafo, exportação nativa pré-configurada para o **Gephi (`.gexf`)**, tabela `.csv` e relatório `.dat`.

---

## 🔄 Arquitetura e Fluxo Algorítmico

Os diagramas de atividades abaixo detalham o ciclo de vida completo da solução, desde a leitura do arquivo GPX até a ponderação do fator de esforço ($F$) e fusão das arestas no grafo:

<table>
  <tr>
    <td align="center" width="50%">
      <img src="out/imagens/uml_atividades_fluxo_geral_pace.png" alt="Fluxo Geral do Sistema" width="100%"/><br/>
      <sub><b>Figura 1:</b> Diagrama de atividades do fluxo geral de construção do grafo e prescrição de <i>pace</i>.</sub>
    </td>
    <td align="center" width="50%">
      <img src="out/imagens/uml_atividades_fator_de_esforco.png" alt="Fluxo de Cálculo do Fator de Esforço" width="100%"/><br/>
      <sub><b>Figura 2:</b> Diagrama de atividades do cálculo do fator de esforço (<i>F</i>), fusão de blocos equivalentes e registro de quilometragem.</sub>
    </td>
  </tr>
</table>

---

## 📐 Modelagem Matemática e Regras de Prescrição

### 1. Distância Geodésica de Haversine e Segmentação Inicial (>= 320 m)
Para cada par de pontos consecutivos do arquivo GPX, a distância horizontal $d$ (em metros) é calculada pela **fórmula de Haversine** sobre as coordenadas em radianos ($\phi$ = latitude, $\lambda$ = longitude, $R = 6371\text{ km}$):

$$
d = 2R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_k)\cos(\phi_{k+1})\sin^2\left(\frac{\Delta\lambda}{2}\right)}\right)
$$

Os deslocamentos são acumulados até atingir ou ultrapassar o limiar de **320 m** (`TRHESHOLD_DIST = 320`), fechando uma aresta no grafo inicial (`G_segment`). A inclinação fracionária $i$ e percentual $i_{\text{pct}}$ do bloco são obtidas pela variação líquida de altitude ($\Delta z$) entre seus extremos:

$$
i = \frac{\Delta z}{d}, \qquad i_{\text{pct}} = i \times 100
$$

Cada bloco recebe uma classificação topográfica:
- **🔺 Subida (Aclive):** $i_{\text{pct}} \ge +3$ (`>= +3%`)
- **🔻 Descida (Declive):** $i_{\text{pct}} < -3$ (`< -3%`)
- **➖ Plano:** $-3 \le i_{\text{pct}} < +3$ (entre `-3%` e `+3%`)

---

### 2. Contração de Arestas em Duas Fases (`G_grouped`)
1. **Agrupamento Estrutural (Teto de 20% da Rota):** Arestas adjacentes de mesma classe de relevo são fundidas enquanto a soma de suas distâncias não exceder **20% da distância total da prova**. A inclinação representativa atribuída ao grupo é a de **maior valor em módulo** ($\max \lvert i_{\text{pct}} \rvert$) entre seus blocos originais.
2. **Fusão Pós-Fator:** Após o cálculo do fator de esforço de cada grupo, blocos vizinhos de mesma classe cujos fatores coincidam até a 4ª casa decimal são unidos em uma única super-aresta, recalculando a distância acumulada, a inclinação máxima e o marcador quilométrico (`Km início a fim`).

---

### 3. Polinômio de Minetti et al. (2002) e Regras de Calibração
O custo energético relativo da corrida $C_r(i)$ (em $\text{J}\cdot\text{kg}^{-1}\cdot\text{m}^{-1}$) em função da inclinação fracionária $i$ é estimado pelo polinômio de quinto grau de Minetti et al. (2002):

$$
C_r(i) = 155,4i^5 - 30,4i^4 - 43,3i^3 + 46,3i^2 + 19,5i + 3,6
$$

A razão entre $C_r(i)$ e o custo basal em terreno plano ($C_r(0) = 3,6\text{ J}\cdot\text{kg}^{-1}\cdot\text{m}^{-1}$) define o fator metabólico $F_e$:

$$
F_e = \frac{C_r(i)}{C_r(0)} = \frac{C_r(i)}{3,6}, \qquad P_{\text{seg}} = P_{\text{base}} \times F
$$

As quatro regras aplicadas na sequência dos blocos são:
1. **Aquecimento no 1º trecho plano:** O primeiro bloco plano recebe $F = 1,05$ (`+5,0%`), iniciando 5% mais lento que o *pace* base.
2. **Progressão nos planos intermediários (Limiar de 14% da prova):** A distância mínima para progressão é 70% do limite estrutural de agrupamento, o que equivale a **14% da rota total**. Nos blocos planos seguintes ($k \ge 2$) com extensão superior a 14% da prova, o ritmo progride 0,75% por posição com um verificador que trava o piso dos trechos intermediários em `0,95`, conforme $F = \max(0,95;\; 1,0 - 0,0075(k - 1))$. Blocos planos curtos (menores ou iguais a `14%` da rota) mantêm o fator do bloco plano anterior e fundem-se a ele caso sejam vizinhos.
3. **Sprint no último trecho plano:** Se houver mais de um segmento plano após a fusão, o último segmento plano recebe um estímulo extra de chegada multiplicando seu fator acumulado por **0,97** ($F_{\text{final}} = F \times 0,97$), sem a trava de `0,95` aplicada aos blocos intermediários.
4. **Limite máximo de `-2%` em descidas:** Embora um bloco seja classificado como descida a partir de `-3%`, o cálculo do fator de esforço no polinômio de Minetti é travado no limite máximo de **`-2%`** ($i = -0,02$). Isso ocorre porque inclinações mais negativas que `-2%` na equação metabólica provocam uma queda acentuada e irrealista do *pace*, exigindo velocidades incompatíveis com a frenagem muscular excêntrica e a segurança articular em ladeiras. Com esse teto em `-2%`, a redução máxima de ritmo nas descidas fica limitada a **`-10,3%`** ($F_e \approx 0,897$).

---

## ⚡ Complexidade e Escalabilidade

- **Complexidade de Tempo Linear `O(N + |V| + |E|)`:** A leitura e a segmentação percorrem os $N$ pontos do arquivo GPX uma única vez, enquanto as etapas de contração e cálculo de ritmo percorrem sequencialmente apenas os vértices e arestas reduzidos. O tempo de execução mantém-se na faixa de poucos milissegundos.
- **Estabilidade Topológica em Rotas Longas (Base de 5 Segmentos):** Quando a entrada cresce para percursos maiores e com mais pontos (ex.: 10 km, 21 km ou 42 km), o teto de agrupamento acompanha proporcionalmente a prova (20% da distância total). Assim, caso o percurso não tenha mudança de relevo, os blocos de 320 m são contraídos em uma **base de 5 segmentos** (cada um com cerca de 20% da prova). Quando há subidas e descidas, apenas as transições de relevo geram subdivisões adicionais sobre essa base, evitando a explosão de vértices e mantendo um plano enxuto para o corredor.

---

## 📊 Resultados: Rota "Corrida Viveza"

No processamento do arquivo `in/Corrida_Viveza.gpx` (distância de **4.956 m**, ganho e perda acumulados de elevação de **75 m** cada) para um *pace* base de **`05:30 min/km`** (`330 s/km`), o algoritmo consolidou a rota em **6 segmentos**, com tempo total previsto de **`28:47`** e *pace* médio de **`05:48 min/km`** (`+5,6%`):

| Trecho | Km Referência | Relevo | Distância (m) | Inclinação (%) | Ajuste / Esforço (%) | Pace Sugerido | Tempo no Trecho |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **Segmento #1** | Km 0.00 a 1.61 | ➖ Plano | 1608 | +1,9% | +5,0% | 05:46 min/km | 09:17 |
| **Segmento #2** | Km 1.61 a 2.25 | 🔺 Subida | 642 | +7,7% | +49,1% | 08:12 min/km | 05:15 |
| **Segmento #3** | Km 2.25 a 2.57 | ➖ Plano | 324 | +1,0% | +5,0% | 05:46 min/km | 01:52 |
| **Segmento #4** | Km 2.57 a 3.21 | 🔻 Descida | 642 | -7,8% | -10,3% | 04:55 min/km | 03:09 |
| **Segmento #5** | Km 3.21 a 4.18 | ➖ Plano | 968 | -1,7% | -2,2% | 05:22 min/km | 05:12 |
| **Segmento #6** | Km 4.18 a 4.96 | ➖ Plano | 773 | -0,5% | -5,9% | 05:10 min/km | 04:00 |
| **🏁 Total / Geral** | **Km 0.00 a 4.96** | **—** | **4956** | **—** | **+5,6%** | **05:48 min/km** | **28:47** |

### Gráficos Exportados pelo Sistema (`out/imagens/`)

<div align="center">
  <img src="out/imagens/curva_pace_relevo.png" alt="Curva de Pace Recomendado e Perfil Altimétrico" width="850"/><br/>
  <sub><b>Figura 3:</b> Curva de <i>pace</i> recomendado por trecho (% do <i>pace</i> base) no painel superior e perfil altimétrico com faixas de relevo no painel inferior.</sub>
</div>

<br/>

<div align="center">
  <img src="out/imagens/grafo_topologia.png" alt="Topologia do Grafo Ponderado da Corrida Viveza" width="680"/><br/>
  <sub><b>Figura 4:</b> Topologia em anel do grafo direcionado ponderado gerada diretamente pelo sistema para o circuito da Corrida Viveza.</sub>
</div>

---

## 📂 Estrutura de Diretórios

```text
Mapping-Route-Street-Run/
├── in/
│   └── Corrida_Viveza.gpx                 # Rota GPX real de exemplo (4.956 m)
├── out/                                   # Artefatos gerados na execução (também exportados via output.zip)
│   ├── imagens/
│   │   ├── curva_pace_relevo.png          # Gráfico estático de pace vs. altimetria (300 DPI)
│   │   ├── grafo_topologia.png            # Imagem da topologia do grafo direcionado
│   │   ├── uml_atividades_fluxo_geral_pace.png
│   │   └── uml_atividades_fator_de_esforco.png
│   ├── grafo_gephi.gexf                   # Grafo XML estruturado com atributos VIZ para o Gephi
│   ├── tabela_ritmo_recomendado.csv       # Tabela consolidada de prescrição por segmento
│   └── output.dat                         # Relatório textual consolidado da execução
├── src/
│   ├── collectors/
│   │   └── gpx_collector.py               # Leitura e validação de trilhas GPX (gpxpy) e filtragem de duplicados
│   ├── core/
│   │   └── graph_builder.py               # Segmentação (>= 320 m), contração (<= 20%) e grafo NetworkX
│   ├── models/
│   │   └── pace_reccom.py                 # Polinômio de Minetti, regras de progressão, sprint (0,97) e fusão
│   ├── services/
│   │   └── route_services.py              # Orquestração da pipeline, exportação GEXF e pacote output.zip
│   ├── views/
│   │   └── chart_view.py                  # Mapas Folium, gráficos interativos Altair e plots Matplotlib
│   ├── Enums/
│   │   └── enum.py                        # Enumerações de relevo (TipoRelevo) e paleta de cores
│   └── utils/
│       └── utils.py                       # Haversine, equação de Minetti e formatação de DataFrames
├── main.py                                # Aplicação legada em Streamlit
├── requirements.txt                       # Dependências Python do projeto
└── README.md                              # Documentação técnica do repositório
```

---

## 🌐 Aplicação Web (Render)

Acesse a aplicação online em: **[https://pacerecomm.onrender.com](https://pacerecomm.onrender.com)**

A interface principal do **Recomendador de Pace** está em [`web/`](web/) e foi construída como uma página estática em **HTML5, CSS3 e JavaScript puro (ES Modules nativos)**, sem frameworks, sem etapa de build, sem Docker e sem servidor backend — todo o processamento do `.gpx` acontece **100% no navegador**.

### Arquitetura e recursos do front-end
- **Tecnologias:** HTML5 semântico com acessibilidade (ARIA), CSS3 com variáveis para **temas claro e escuro**, fonte `Inter` com números tabulares, **Leaflet + OpenStreetMap** (via CDN) para o mapa interativo, **SVG inline** para os gráficos e topologia em grafo, e **JSZip** (via CDN) para geração do pacote `.zip`.
- **Fluxo focado e responsivo:** após calcular o plano, a configuração inicial é recolhida (com atalho **“Quer tentar novamente?”** ao final da página) e detalhes secundários ficam agrupados em blocos recolhíveis **“Mais detalhes”**.
- **Ajuste de pace em tempo real:** barra direta no resultado para alterar minutos/segundos (`±5 s`, `02:00`–`15:59 min/km`) recalculando os ritmos e tempos instantaneamente.
- **Tabela adaptativa:** exibição completa de 8 colunas no desktop (`≥ 900 px`) e tabela compacta com apenas **Km** e **Pace sugerido** em telas menores (`< 900 px`), expansível por toque.
- **Exportação completa (`.zip`):** gera localmente `curva_pace_relevo.png`, `grafo_topologia.png`, `tabela_ritmo_recomendado.csv`, `grafo_gephi.gexf` e `output.dat`.

### Executar localmente

```bash
python3 -m http.server 8000 --directory web
```

Abra `http://localhost:8000`.

### Testar o cálculo

```bash
node --test web/src/core/model.test.js
```

### Deploy no Render (Static Site)

O repositório inclui [`render.yaml`](render.yaml) configurado como **Static Site** sem build:

- **Tipo:** `static`
- **Build Command:** *(vazio)*
- **Publish Directory:** `web`

Basta conectar o repositório no painel do Render via **New → Blueprint** ou **New → Static Site** com **Publish Directory: `web`**.

---

## 🐍 Versão Legada (Python / Streamlit)

> **Nota:** A versão original em Python + Streamlit (`main.py` e `src/`) permanece no repositório apenas como referência legada do algoritmo original.

---

## 🛣️ Trabalhos Futuros (Roadmap)

- [ ] **Integração com a API do Strava:** Extração automática do *pace* base do corredor em terreno plano e calibração individualizada das taxas de perda em subidas e de progressão em planos a partir do histórico de treinos.
- [ ] **Segmentação Topográfica Adaptativa (*Change-Point Detection*):** Substituição do corte espacial fixo de 320 m pela detecção automática de pontos de inflexão na série altimétrica suavizada, instanciando vértices exatamente no início e no fim de cada rampa para evitar a diluição de subidas curtas entre blocos vizinhos.
- [ ] **Validação Experimental em Campo:** Ensaios práticos com corredores voluntários no percurso da Corrida Viveza, confrontando o ritmo prescrito com o ritmo realizado, frequência cardíaca e percepção subjetiva de esforço.

---

## 📚 Referências Científicas

1. **Minetti, A. E., Moia, C., Roi, G. S., Susta, D., & Ferretti, G. (2002).** *Energy cost of walking and running at extreme uphill and downhill slopes*. **Journal of Applied Physiology**, vol. 93, no. 3, pp. 1039–1046. DOI: [`10.1152/japplphysiol.01177.2001`](https://doi.org/10.1152/japplphysiol.01177.2001).
2. **Diestel, R. (2017).** *Graph Theory*, 5th ed. Berlin, Germany: **Springer**.
3. **Gottschall, J. S., & Kram, R. (2005).** *Ground reaction forces during downhill and uphill running*. **Journal of Biomechanics**, vol. 38, no. 3, pp. 445–452. DOI: [`10.1016/j.jbiomech.2004.04.023`](https://doi.org/10.1016/j.jbiomech.2004.04.023).
4. **Vernillo, G., Giandolini, M., Edwards, W. B., Morin, J.-B., Samozino, P., Horvais, N., & Millet, G. Y. (2017).** *Biomechanics and physiology of uphill and downhill running*. **Sports Medicine**, vol. 47, no. 4, pp. 615–629. DOI: [`10.1007/s40279-016-0605-y`](https://doi.org/10.1007/s40279-016-0605-y).
5. **Silva, F., & Silva, M. P. (2026).** *Dataset para otimização de rotas de corrida e modelagem de esforço baseado em grafos*. **Zenodo**. DOI: [`10.5281/zenodo.23809922`](https://doi.org/10.5281/zenodo.23809922).

<details>
<summary><b>📌 Como citar este projeto (BibTeX)</b></summary>

```bibtex
@misc{silva2026pace,
  author       = {Silva, Felipe and Silva, Michel Pires da},
  title        = {Sistema de Mapeamento de Corrida de Rua Ponderando Segmentos},
  institution  = {CEFET-MG Campus V},
  address      = {Divin{\'o}polis, Brasil},
  year         = {2026},
  doi          = {10.5281/zenodo.23809922},
  url          = {https://github.com/Felipe0132/Mapping-Route-Street-Run}
}
```
</details>
