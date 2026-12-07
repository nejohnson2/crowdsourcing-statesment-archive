# Literature Review: AI Models and Datasets for Historical Newspaper Extraction

**Date:** March 30, 2026
**Scope:** Models, datasets, and pipelines for extracting articles, images, and metadata from scanned historical newspapers.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Document Layout Analysis Models](#2-document-layout-analysis-models)
3. [Historical OCR Models](#3-historical-ocr-models)
4. [Article Segmentation Models](#4-article-segmentation-models)
5. [Vision-Language Models (Emerging)](#5-vision-language-models-emerging)
6. [End-to-End Pipelines](#6-end-to-end-pipelines)
7. [Datasets for Layout Analysis](#7-datasets-for-layout-analysis)
8. [Datasets for OCR Training](#8-datasets-for-ocr-training)
9. [Datasets for Article Segmentation](#9-datasets-for-article-segmentation)
10. [Datasets for Named Entity Recognition](#10-datasets-for-named-entity-recognition)
11. [Image Extraction Datasets](#11-image-extraction-datasets)
12. [Competitions and Shared Tasks](#12-competitions-and-shared-tasks)
13. [Recommendations](#13-recommendations)
14. [References](#14-references)

---

## 1. Executive Summary

The field of historical newspaper digitization has matured significantly. A typical extraction pipeline involves three stages: (1) **layout analysis** to segment a page into regions (articles, headlines, images, ads), (2) **OCR** to extract text from each region, and (3) **post-processing** for article association, named entity recognition, and metadata enrichment.

Key findings:

- **Layout analysis** is best served by YOLO-family or Detectron2-based models, with the Newspaper Navigator model and DocLayout-YOLO leading for newspaper-specific tasks.
- **OCR on historical material** has been transformed by vision-language models. Pixtral 12B achieved a median 1% CER on 19th-century newspapers, outperforming Tesseract (5%) and EasyOCR (28%) by wide margins.
- **Article segmentation** remains the hardest sub-problem, but recent work (American Stories, NewsEye) has produced usable pipelines at scale.
- **Datasets are abundant.** The American Stories dataset alone provides 438 million structured article texts from ~20 million Chronicling America pages. Multiple annotated layout datasets (ENP, Newspaper Navigator, Chronicling Germany) provide training data for detection models.
- **Cost of large-scale processing** has dropped dramatically: the "Reading the Unreadable" project processed 84,509 pages for ~$300 using Pixtral's batch API.

---

## 2. Document Layout Analysis Models

### 2.1 LayoutParser + Detectron2

- **Source:** Shen et al., ICDAR 2021 ([arXiv 2103.15348](https://arxiv.org/abs/2103.15348))
- **Architecture:** Wraps Detectron2 (Faster R-CNN, Mask R-CNN, RetinaNet) in a unified Python toolkit with a Model Zoo of pre-trained models.
- **Newspaper-specific model:** The **Newspaper Navigator** model (Faster R-CNN R-50 FPN) detects 7 categories on historical newspaper pages: photographs, illustrations, maps, comics/cartoons, editorial cartoons, headlines, and advertisements.
- **Performance:** 63.4% mAP on Newspaper Navigator validation set.
- **Open source:** Yes. [GitHub](https://github.com/Layout-Parser/layout-parser)

### 2.2 DocLayout-YOLO

- **Source:** OpenDataLab, 2024 ([arXiv 2410.12628](https://arxiv.org/abs/2410.12628))
- **Architecture:** Based on YOLOv10, with a Global-to-Local Controllable Receptive Module for multi-scale document element detection. Pre-trained on DocSynth-300K (synthetic documents).
- **Performance:** mAP 79.7 on DocLayNet; AP50 93.4. Surpasses LayoutLMv3, DiT-Cascade, and DINO in accuracy while maintaining real-time speed.
- **Open source:** Yes. [GitHub](https://github.com/opendatalab/DocLayout-YOLO)

### 2.3 YOLOv12 for Newspaper Layout Detection

- **Source:** ICCK 2025
- **Architecture:** Enhanced YOLOv12 trained on a multilingual newspaper dataset.
- **Performance:** mAP@50 of 0.88 on multilingual newspaper test set.

### 2.4 YOLO Comparative Study on Historical Brazilian Newspapers

- **Source:** MDPI Applied Sciences, 2025 ([link](https://www.mdpi.com/2076-3417/15/6/3164))
- **Architecture:** Evaluated YOLOv8 through YOLOv11 on the BHN (Brazilian Historical Newspapers) dataset.
- **Performance:** YOLOv8 was the best performer with 81% Recall and 89% mAP.

### 2.5 Surya

- **Source:** Datalab (7,100+ GitHub stars)
- **Architecture:** Multilingual OCR toolkit with layout analysis, reading order detection (graph neural networks), and table recognition in 90+ languages.
- **Performance:** Outperforms Tesseract in speed and accuracy; rivals cloud OCR services.
- **Open source:** Yes. [GitHub](https://github.com/datalab-to/surya)

### 2.6 DocTR

- **Source:** Mindee
- **Architecture:** End-to-end OCR library (text detection + recognition). Reconstructs document layout with line sorting.
- **Open source:** Yes. [GitHub](https://github.com/mindee/doctr)

---

## 3. Historical OCR Models

### 3.1 Tesseract (with Historical Fine-tuning)

- **Source:** Google / Library of Congress
- **Architecture:** LSTM-based OCR engine (v4/v5). Supports fine-tuning on historical typefaces with as few as 400 iterations.
- **Performance:** Fine-tuning on historical documents showed 15.68 pp decrease in CER and 19.95 pp decrease in WER vs. base model.
- **Best for:** Large-scale batch processing where cost must be near zero.
- **Open source:** Yes. [GitHub](https://github.com/tesseract-ocr/tesseract)

### 3.2 Kraken

- **Source:** Benjamin Kiessling (fork of OCRopus)
- **Architecture:** Full pipeline with CNN + BiLSTM + CTC for text recognition. Fully trainable for both layout and recognition. Excels at right-to-left scripts and complex historical formats.
- **Open source:** Yes. [GitHub](https://github.com/mittagessen/kraken)

### 3.3 Calamari OCR

- **Source:** TensorFlow-based, fork of Kraken/OCRopus
- **Architecture:** Line-based text recognition with ensemble deep learning. Multiple models can be ensembled for highest accuracy.
- **Best for:** Maximizing accuracy on difficult historical printed text.
- **Open source:** Yes. [GitHub](https://github.com/Calamari-OCR/calamari)

### 3.4 PERO OCR

- **Source:** Brno University of Technology (Czech Ministry of Culture NAKI II project)
- **Architecture:** Full pipeline (paragraph detection, line detection, transcription, language model refinement). Specialized for low-quality microfilm scans and European historical newspapers. Handles Fraktur/Blackletter.
- **Output:** ALTO, PAGE XML, plain text.
- **Availability:** Web app, API, and Python package on PyPI. [pero-ocr.fit.vutbr.cz](https://pero-ocr.fit.vutbr.cz/)
- **Open source:** Yes. [GitHub](https://github.com/DCGM/pero-ocr)

### 3.5 TrOCR (Transformer-based)

- **Source:** Microsoft, 2021 ([arXiv 2109.10282](https://arxiv.org/abs/2109.10282))
- **Architecture:** Encoder-decoder transformer (BEiT image encoder + RoBERTa text decoder). Available in base/large variants for printed and handwritten text.
- **Performance:** State-of-the-art on IAM Handwriting and SROIE printed text benchmarks.
- **Best for:** Fine-tuning on specific historical typefaces via HuggingFace.
- **Open source:** Yes. [HuggingFace](https://huggingface.co/microsoft/trocr-large-printed)

### 3.6 OCR4all + LAREX

- **Source:** University of Wuerzburg
- **Architecture:** Semi-automatic OCR workflow combining LAREX (interactive layout analysis) with Kraken/Calamari engines. Uses PAGE XML. Continuous model training.
- **Performance:** CER below 0.5% on early printed books. Outperforms ABBYY FineReader on historical materials.
- **Open source:** Yes. [ocr4all.org](https://www.ocr4all.org/)

### 3.7 Transkribus

- **Source:** READ project (EU Horizon 2020), operated by READ-COOP SCE
- **Architecture:** AI platform for historical document recognition (HTR + OCR). Supports 100+ languages and complex multi-column layouts.
- **Availability:** Freemium. Not fully open source. [transkribus.org](https://www.transkribus.org/)

---

## 4. Article Segmentation Models

### 4.1 NewsEye Article Separation

- **Source:** NewsEye Project (EU Horizon 2020, Project ID: 770299)
- **What it does:** Dedicated article segmentation pipeline that divides newspaper pages into individual articles. Handles multi-column layouts in German, Finnish, and French historical newspapers (1850--1950).
- **Open source:** Yes. [GitHub](https://github.com/NewsEye/Article-Separation)

### 4.2 dhSegment / dhSegment-text (EPFL)

- **Source:** Ares Oliveira et al., ICDAR 2018 ([arXiv 1804.10371](https://arxiv.org/abs/1804.10371))
- **Architecture:** Generic CNN pixel-wise segmentation (ResNet50 backbone). The dhSegment-text variant adds multimodal (visual + OCR text embeddings) segmentation for newspapers.
- **Performance:** Multimodal version consistently outperforms visual-only baselines on Swiss/Luxembourgish newspapers with better cross-source generalization.
- **Open source:** Yes. [GitHub](https://github.com/dhlab-epfl/dhSegment)

### 4.3 American Stories Pipeline

- **Source:** Dell Research Lab, Harvard (NeurIPS 2023)
- **What it does:** Full pipeline for extracting structured articles from Chronicling America pages: layout detection, legibility classification, OCR, and article association across multiple bounding boxes.
- **Scale:** Processed ~20 million pages, producing 438 million structured article texts.

### 4.4 FCN / Transfer Learning Approaches

- **FCN for Article Segmentation:** IEEE ICDAR 2018 ([link](https://ieeexplore.ieee.org/document/8270006/)). Treats article segmentation as semantic segmentation.
- **Transfer Learning:** TPDL 2024 ([Springer](https://link.springer.com/chapter/10.1007/978-3-031-72437-4_13)). Applies transfer learning with deep neural networks to segment articles from historical newspaper images.

### 4.5 Le Semaphore Pipeline (2025)

- **Source:** ACM JOCCH, 2025 ([link](https://dl.acm.org/doi/10.1145/3800678))
- **What it does:** Processed Le Semaphore de Marseille (35,703 issues, 1827--1944) with layout analysis + OCR + generative AI.
- **Performance:** 96% F1-score in paragraph segmentation.

---

## 5. Vision-Language Models (Emerging)

### 5.1 Pixtral 12B for 19th-Century Newspapers

- **Source:** Jonathan Bourne, Feb 2025 ([arXiv 2502.14901](https://arxiv.org/abs/2502.14901))
- **Pipeline:** DocLayout-YOLO (layout) -> Pixtral 12B (OCR) -> Mistral Large + ModernBERT (classification).
- **Performance:** Median CER of **1%** on 19th-century newspapers -- 5x better than Tesseract (5%), 28x better than EasyOCR (28%).
- **Scale:** Processed 84,509 pages for ~$300 total. Produced the NCSE v2.0 dataset (1.4 million entries, 321 million words).

### 5.2 GPT-4 Vision as OCR Engine

- **Source:** Springer LNCS, 2024 ([link](https://link.springer.com/chapter/10.1007/978-3-031-72440-4_1))
- **Key findings:** Excellent results on degraded text where traditional OCR struggles. As low as 1% CER when used for post-correction. Limitations: high cost, slow runtime, image size constraints.

### 5.3 Mistral OCR 3

- **Source:** Mistral AI, Dec 2025 ([link](https://mistral.ai/news/mistral-ocr-3))
- **Performance:** 74% win rate vs. competitors on forms, scans, tables, handwritten content. A national museum reports 93% accuracy on 20+ ancient scripts.
- **Cost:** $2 per 1,000 pages (batch: $1/1,000).

### 5.4 Practical Guidance

VLMs are currently the highest-quality option for difficult/degraded material but have trade-offs:
- **Pros:** Best accuracy on hard cases, no pipeline tuning needed, structured output in one pass.
- **Cons:** API cost at scale, slower than specialized OCR, rate limits.
- **Best use:** Post-correction of traditional OCR output, or direct OCR on small-to-medium collections where accuracy matters most.

---

## 6. End-to-End Pipelines

### 6.1 Major Historical Newspaper Projects

| Project | Scale | Key Contribution | Status |
|---------|-------|-------------------|--------|
| **Chronicling America** (LOC) | 23M+ pages | Largest US historical newspaper archive; Tesseract-based OCR reprocessing underway | Active |
| **Newspaper Navigator** (LOC) | 16.3M pages | Extracted visual content (7 classes) from Chronicling America using Detectron2 | Complete, open source |
| **NewsEye** (EU H2020) | 2.4M pages | Full pipeline: layout, OCR, article separation, NER, stance detection | Completed 2022, tools on GitHub |
| **Europeana Newspapers** | 12M pages | OCR + article-level OLR across 23 European libraries | Completed 2015 |
| **IMPACT** | 500K+ images | Historical OCR improvement: preprocessing, adaptive OCR, post-correction | Legacy: IMPACT Centre of Competence |
| **Impresso** (EPFL) | 200 yrs of newspapers | Swiss/Luxembourg newspapers: NER, topic modeling, text reuse, article segmentation | Active through 2027 |
| **American Stories** (Harvard) | 20M pages | 438M structured articles from Chronicling America | Complete, on HuggingFace |

### 6.2 Recommended Pipeline Architecture (2026)

```
Scanned Page Image
        |
        v
  [Layout Detection]          -- DocLayout-YOLO or LayoutParser (Newspaper Navigator model)
        |
        v
  [Region Classification]     -- Article text, headline, image, ad, separator
        |
        +---> [Image Regions]  -- Extract, classify (photo/illustration/map/cartoon)
        |
        +---> [Text Regions]
                |
                v
          [OCR]                -- Pixtral 12B / Mistral OCR (high-quality)
                |              -- OR Tesseract/PERO OCR (budget, at scale)
                v
          [Article Association]-- Group text blocks into articles
                |              -- American Stories pipeline or NewsEye Article Separation
                v
          [Post-processing]    -- NER, topic classification, metadata enrichment
                               -- BERT-based NER (HIPE models) or LLM-based extraction
```

---

## 7. Datasets for Layout Analysis

### 7.1 ENP (Europeana Newspapers) Dataset

- **Size:** 8,449 page images, 78,863 annotated segments from 12 European national libraries
- **Annotations:** Region outlines, region type labels, full Unicode text, reading order
- **Format:** PAGE XML
- **Availability:** Open. [primaresearch.org/datasets/ENP](https://www.primaresearch.org/datasets/ENP)
- **Paper:** Clausner et al., ICDAR 2015

### 7.2 Newspaper Navigator Training Data

- **Size:** ~10,000 verified bounding box annotations from the Beyond Words crowdsourcing initiative (WWI-era pages)
- **Categories:** 7 classes (photographs, illustrations, maps, comics, editorial cartoons, headlines, ads)
- **Availability:** Public domain. [GitHub](https://github.com/LibraryOfCongress/newspaper-navigator), HuggingFace: `biglam/loc_beyond_words`

### 7.3 Chronicling Germany Dataset

- **Size:** 581 annotated pages (1852--1924), ~26,000 layout polygon regions, ~330,000 text lines
- **Annotations:** TextRegion (paragraph, header, heading, caption, inverted_text), SeparatorRegion, TableRegion, GraphicRegion
- **Format:** PAGE XML
- **Availability:** Open. [GitLab](https://gitlab.uni-bonn.de/digital-history/Chronicling-Germany-Dataset)
- **Paper:** arXiv:2401.16845 (2024)

### 7.4 PRImA Layout Analysis Dataset

- **Size:** 1,240 images (magazines, newspapers, scientific publications)
- **Annotations:** Physical and logical layout ground truth (regions, text lines, words, glyphs, reading order)
- **Format:** PAGE XML
- **Availability:** Open. [primaresearch.org](https://www.primaresearch.org/datasets/Layout_Analysis)

### 7.5 HJDataset (Historical Japanese Documents)

- **Size:** 250,000+ layout element annotations, 7 types
- **Annotations:** Bounding boxes, masks, hierarchical structures, reading orders
- **Availability:** Annotations open (Apache 2.0); images via request. [dell-research-harvard.github.io/HJDataset](https://dell-research-harvard.github.io/HJDataset/)
- **Pre-trained models available:** Faster R-CNN, Mask R-CNN, RetinaNet

### 7.6 General Document Layout Datasets (Useful for Pre-training)

| Dataset | Size | Categories | Source |
|---------|------|------------|--------|
| **DocLayNet** (IBM, 2022) | 80,863 pages | 11 categories, diverse document types | IBM Research |
| **PubLayNet** | 360K+ pages | 5 categories (Text, Title, List, Table, Figure) | Scientific articles |
| **DocBank** | 500K pages | Token-level annotations | arXiv papers |

---

## 8. Datasets for OCR Training

### 8.1 IMPACT Dataset

- **Size:** 500,000+ text-based images. The KB subset: 2,055 book pages (1630--1796), 1,024 newspaper pages (1618--1885), 1,179 parliamentary proceedings (1814--1945)
- **Quality:** Manually corrected to 99.95% character accuracy (paper originals) or 99.5% (microfilm)
- **Format:** PAGE XML
- **Availability:** Open. [lab.kb.nl](https://lab.kb.nl/dataset/ground-truth-impact-project)

### 8.2 KB Historical Newspapers OCR Ground Truth

- **Size:** 2,000 newspaper pages
- **Quality:** Manually corrected to 99.95% (paper) or 99.5% (microfilm) character accuracy
- **Availability:** Open. [lab.kb.nl](https://lab.kb.nl/dataset/historical-newspapers-ocr-ground-truth)

### 8.3 Reichsanzeiger-GT

- **Size:** 101 newspaper pages (1820--1939), 65,563 text regions, 412 table regions, 119,429 text lines, 490,679 words
- **Script:** Fraktur (Blackletter)
- **Format:** PAGE XML (OCR-D Level 2)
- **Availability:** Open.
- **Paper:** Schmidt, Kamlah & Stefan, 2024

### 8.4 Overproof Dataset

- **Source:** Evershed and Fitch (Australian TROVE collection)
- **Contents:** Three sub-datasets of paired noisy OCR and corrected ground truth
- **Caveat:** Dataset 1 has crowd-sourcing quality issues; Datasets 2 and 3 are more reliable

### 8.5 OCR-D Ground Truth Corpus

- **Size:** Pages from publications printed 1500--1900
- **Annotations:** Multi-level ground truth (standardized guidelines)
- **Format:** PAGE XML
- **Availability:** Open. [ocr-d.de/en/data](https://ocr-d.de/en/data)

### 8.6 Chronicling America Bulk OCR

- **Size:** 23+ million pages (1700s--1963)
- **Format:** METS/ALTO XML
- **Quality:** Machine-generated OCR (silver standard, not manually corrected)
- **Availability:** Public domain, bulk download. [chroniclingamerica.loc.gov/ocr](https://chroniclingamerica.loc.gov/ocr/)
- **Use:** Pre-training and distant supervision, not direct supervised training

---

## 9. Datasets for Article Segmentation

### 9.1 American Stories

- **Size:** 438 million structured article texts from ~20 million Chronicling America pages
- **Annotations:** Full article texts with layout detection, legibility classification, and article association
- **Format:** Parquet
- **Availability:** Open. [HuggingFace](https://huggingface.co/datasets/dell-research-harvard/AmericanStories)
- **Paper:** Dell et al., NeurIPS 2023

### 9.2 Newswire Dataset

- **Size:** 2.7 million unique public domain U.S. newswire articles (1878--1977)
- **Annotations:** Georeferenced locations (18,209 distinct), topic classification, 43.7M named entity mentions, 61,933 disambiguated individuals
- **Format:** Parquet (CC-BY)
- **Availability:** Open. [HuggingFace](https://huggingface.co/datasets/dell-research-harvard/newswire)
- **Paper:** NeurIPS 2024

### 9.3 EPFL/Impresso Segmentation Dataset

- **Size:** Manually segmented articles from 4 Swiss and Luxembourgish historical newspapers
- **Annotations:** 4 article classes: serial, stock exchange tables, weather forecast, death notices
- **Availability:** Open. [Zenodo (doi:10.5281/zenodo.3706863)](https://doi.org/10.5281/zenodo.3706863)

### 9.4 Swiss Newspaper Dataset (ARGUS)

- **Size:** ~5,500 pages from major Swiss newspapers (2016), 426 fully labeled pages
- **Annotations:** Professional annotator-marked article borders
- **Paper:** ICDAR 2017

### 9.5 BigLAM Historic Newspaper Collections (HuggingFace)

A curated collection at [HuggingFace](https://huggingface.co/collections/biglam/historic-newsaper-datasets-64fadf6567096272ae6325e9) including:

| Dataset | Size | Description |
|---------|------|-------------|
| `dell-research-harvard/AmericanStories` | 438M articles | Structured texts from Chronicling America |
| `biglam/europeana_newspapers` | 11.9M records, 32B tokens | Multiple European languages |
| `PleIAs/French-PD-Newspapers` | 2.25M records | French public domain newspapers |
| `biglam/hmd_newspapers` | 3.07M records | Heritage Made Digital newspapers |
| `biglam/bnl_newspapers1841-1879` | 631K records | National Library of Luxembourg |

---

## 10. Datasets for Named Entity Recognition

### 10.1 HIPE-2022 Shared Task Datasets

- **Languages:** German, French, English, Finnish, Swedish
- **Components:**
  - `hipe2020`: Historical newspapers (DE, FR, EN)
  - `newseye`: Historical newspapers 1850--1950 (DE, FI, FR, SE)
  - `letemps`: French historical newspapers
  - `topres19th`: British newspapers 1780--1870
  - `sonar`: German historical newspapers
  - `ajmc`: Classical commentaries (DE, FR, EN)
- **Annotations:** Coarse NER, fine-grained NER with subtypes, nested entities, entity linking to Wikidata
- **Format:** TSV with IOB tagging
- **Availability:** Open. [GitHub](https://github.com/hipe-eval/HIPE-2022-data)

### 10.2 Europeana Newspapers NER Corpora

- **Languages:** Dutch, French, German
- **Format:** BIO/IOB (one token per line)
- **Caveat:** Contains OCR errors; requires cleaning for gold-standard evaluation
- **Availability:** Open. [GitHub](https://github.com/EuropeanaNewspapers/ner-corpora)

### 10.3 Other NER Datasets

| Dataset | Language | Period | Source |
|---------|----------|--------|--------|
| **TopRes19th** | English | 1780--1870 | Living with Machines |
| **Chinese Historical Newspapers NER/EL** | Chinese | 1872--1949 | ACL LREC 2024 |
| **HistNERo** | Romanian | 1817--1990 | HuggingFace: `avramandrei/histnero` |
| **ZEFYS2025** | German | Historical | KONVENS 2025 |

---

## 11. Image Extraction Datasets

### 11.1 Newspaper Navigator Extracted Content

- **Size:** Visual content extracted from 16.3 million Chronicling America pages
- **Categories:** Photographs, illustrations, maps, comics, editorial cartoons, advertisements, headlines
- **Includes:** Bounding boxes, OCR-derived captions, image embeddings
- **Availability:** Public domain. [GitHub](https://github.com/LibraryOfCongress/newspaper-navigator), HuggingFace: `biglam/newspaper-navigator`

### 11.2 Beyond Words Annotations

- **Size:** ~10,000 verified annotations on WWI-era newspaper pages
- **Annotations:** Bounding boxes, transcribed captions, content creator information
- **Availability:** Public domain. [LOC Labs](https://labs.loc.gov/work/experiments/beyond-words/), HuggingFace: `biglam/loc_beyond_words`

### 11.3 ENP Dataset (Visual Regions)

- **Size:** 8,449 pages with graphic region annotations alongside text regions
- **Format:** GraphicRegion annotations in PAGE XML

---

## 12. Competitions and Shared Tasks

### 12.1 HIPE-OCRepair 2026 (ICDAR 2026) -- Upcoming

- **Task:** LLM-assisted OCR post-correction for multilingual historical documents
- **Languages:** English, French, German (17th--20th century)
- **Timeline:** Training data released March 2, 2026; evaluation April 6--8, 2026; presentation at ICDAR 2026 (Aug 31 -- Sep 4)
- **Website:** [hipe-eval.github.io/HIPE-OCRepair-2026](https://hipe-eval.github.io/HIPE-OCRepair-2026/)

### 12.2 HIPE Shared Task Series (CLEF/ICDAR)

- **HIPE-2020:** 13 teams, 75 runs. NER and entity linking on historical newspapers. Key finding: neural approaches work well with sufficient data but struggle with OCR noise.
- **HIPE-2022:** Expanded to more languages and domain-specific entities.

### 12.3 ICDAR Competitions

- **ICDAR 2013 HNLA:** First competition specifically on historical newspaper layout analysis (50 newspaper images from IMPACT dataset).
- **ICDAR 2019:** Magazine article segmentation, German-Brazilian newspaper layout analysis, baseline detection.
- **ICDAR 2025:** Historical map text detection (related domain).

---

## 13. Recommendations

### For This Project

Based on the literature, the following approach is recommended for extracting articles and images from scanned historical newspapers:

#### Tier 1: Quick Start (Leverage Existing Work)

1. **Use the American Stories pipeline** if working with Chronicling America content -- 438M pre-extracted articles are already available on HuggingFace.
2. **Use Newspaper Navigator** for image extraction -- 16.3M pages of pre-extracted visual content from Chronicling America.

#### Tier 2: Custom Pipeline (Best Quality)

1. **Layout detection:** DocLayout-YOLO (best speed/accuracy trade-off) or LayoutParser with Newspaper Navigator weights.
2. **OCR:** Pixtral 12B or Mistral OCR 3 for best quality (~$1--2 per 1,000 pages). Fall back to PERO OCR or fine-tuned Tesseract for zero-cost processing.
3. **Article segmentation:** NewsEye Article Separation or the American Stories association algorithm.
4. **NER:** Fine-tuned BERT model using HIPE-2022 data.

#### Tier 3: Model Training (If Needed)

If training custom models, the following datasets are most relevant:

| Task | Best Dataset | Size | Format |
|------|-------------|------|--------|
| Layout detection | ENP + Chronicling Germany + Beyond Words | ~9K annotated pages | PAGE XML |
| OCR training | IMPACT + KB Ground Truth | 3K+ newspaper pages | PAGE XML |
| Article segmentation | American Stories Training | Large | Parquet |
| NER | HIPE-2022 | 6 datasets, 5 languages | TSV/IOB |
| Image extraction | Beyond Words | 10K annotations | Bounding boxes |

### Key Trade-offs

| Factor | Budget Approach | Quality Approach |
|--------|----------------|------------------|
| **OCR** | Tesseract (fine-tuned) or PERO OCR | Pixtral 12B / Mistral OCR 3 |
| **Layout** | LayoutParser (pre-trained) | DocLayout-YOLO (fine-tuned on newspaper data) |
| **Cost per 1K pages** | ~$0 (open source) | ~$2 (API-based) |
| **Expected CER** | 3--8% | 1--2% |
| **Setup effort** | Medium (model selection + config) | Low (API call) |

---

## 14. References

### Papers

1. Shen, Z. et al. "LayoutParser: A Unified Toolkit for Deep Learning Based Document Image Analysis." ICDAR 2021. arXiv:2103.15348.
2. Lee, B.C.G. et al. "The Newspaper Navigator Dataset: Extracting Headlines and Visual Content from 16 Million Historic Newspaper Pages in Chronicling America." CIKM 2020. arXiv:2005.01583.
3. Dell, M. et al. "American Stories: A Large-Scale Structured Text Dataset of Historical U.S. Newspapers." NeurIPS 2023.
4. Ares Oliveira, S. et al. "dhSegment: A deep learning approach to historical document processing." ICDAR 2018. arXiv:1804.10371.
5. Bourne, J. "Reading the Unreadable: Creating a dataset of 19th century English newspapers using image-to-text language models." Feb 2025. arXiv:2502.14901.
6. Li, M. et al. "TrOCR: Transformer-based Optical Character Recognition with Pre-trained Models." 2021. arXiv:2109.10282.
7. Clausner, C. et al. "The ENP Image and Ground Truth Dataset of Historical Newspapers." ICDAR 2015.
8. "Newswire: A Large-Scale Structured Database of a Century of Historical News." NeurIPS 2024.
9. "Automating the Extraction of Structured Data from Large Newspaper Corpora." ACM JOCCH, 2025.
10. "Enhancing OCR in historical documents with complex layouts through machine learning." Springer IJDL, 2025.
11. "Exploring the Capabilities of GPT4-Vision as OCR Engine." Springer LNCS, 2024.

### Tools and Repositories

- LayoutParser: https://github.com/Layout-Parser/layout-parser
- DocLayout-YOLO: https://github.com/opendatalab/DocLayout-YOLO
- Newspaper Navigator: https://github.com/LibraryOfCongress/newspaper-navigator
- NewsEye Article Separation: https://github.com/NewsEye/Article-Separation
- dhSegment: https://github.com/dhlab-epfl/dhSegment
- Surya: https://github.com/datalab-to/surya
- PERO OCR: https://github.com/DCGM/pero-ocr
- Kraken: https://github.com/mittagessen/kraken
- Calamari: https://github.com/Calamari-OCR/calamari
- OCR4all: https://github.com/OCR4all/OCR4all
- Tesseract: https://github.com/tesseract-ocr/tesseract
- Awesome Historical Newspaper Analysis: https://github.com/Duke-Chronicle-Project/awesome-historical-newspaper-analysis

### Datasets

- American Stories: https://huggingface.co/datasets/dell-research-harvard/AmericanStories
- Newswire: https://huggingface.co/datasets/dell-research-harvard/newswire
- BigLAM Collection: https://huggingface.co/collections/biglam/historic-newsaper-datasets-64fadf6567096272ae6325e9
- HIPE-2022: https://github.com/hipe-eval/HIPE-2022-data
- ENP Dataset: https://www.primaresearch.org/datasets/ENP
- Chronicling America: https://chroniclingamerica.loc.gov/
- IMPACT Dataset: https://lab.kb.nl/dataset/ground-truth-impact-project
