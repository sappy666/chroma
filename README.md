<div align="center">

```
              ✦                         ˚        ✧
       ✧            .      ⋆                          .
   ˚        ██████ ██   ██ ██████   ██████  ███    ███  █████      ⋆
            ██     ██   ██ ██   ██ ██    ██ ████  ████ ██   ██
     ⋆      ██     ███████ ██████  ██    ██ ██ ████ ██ ███████   ✦
            ██     ██   ██ ██   ██ ██    ██ ██  ██  ██ ██   ██
  ✧         ██████ ██   ██ ██   ██  ██████  ██      ██ ██   ██       ˚
        .        ⋆           ✦  gradient studio  ✦           ⋆
     ˚                 ✧                              .          ✧
```

### ✦ Fondos etéreos, texturas y destellos — directo en tu navegador ✧

[![Abrir CHROMA](https://img.shields.io/badge/✦_abrir-chroma-f7b8d4?style=for-the-badge&labelColor=202126)](https://sappy666.github.io/chroma/)
[![Instagram](https://img.shields.io/badge/@sappy.error-instagram-e6c3ec?style=for-the-badge&logo=instagram&logoColor=white&labelColor=202126)](https://www.instagram.com/sappy.error/)
![HTML · CSS · JS](https://img.shields.io/badge/vanilla-html_·_css_·_js-b9d8ff?style=for-the-badge&labelColor=202126)

<br>

<img src="assets/og-image.jpg" alt="CHROMA — estudio de gradientes" width="100%">

</div>

<br>

## ✦ Qué es

**CHROMA** es un pequeño estudio para crear gradientes suaves con grano, halos de luz y destellos iridiscentes.
Arrastras los puntos de color, ajustas la textura y exportas en alta resolución. Sin instalar nada, sin cuentas, sin servidores: todo se genera en tu navegador.

## ✧ Lo que puedes hacer

| | |
|---|---|
| 🎨 **Paleta cromática** | Hasta 10 colores, o extrae la paleta de cualquier imagen |
| ✦ **Colecciones** | Dreamy · Aurora · Holographic · Analog Film · Soft Bloom · Sunset |
| 🌫️ **Composición** | Difusión, distorsión, barrido vertical, halo luminoso, saturación y luz |
| 🎞️ **Textura** | Grano de película, papel o analógico cromático — o sube tu propia textura |
| ✧ **Destellos** | Cantidad, tamaño, intensidad, rayos de estrella y color (iridiscente, blanco o paleta) |
| ↶ **Historial** | Deshacer / rehacer con `Ctrl + Z` y `Ctrl + Shift + Z` |
| 🌗 **Tema** | Claro u oscuro, recuerda tu elección |
| ↓ **Exportación** | PNG o JPG hasta 4096 px · 1:1, 16:9, 9:16 y 4:5 |

## ⋆ Usarlo en local

No necesita dependencias. Clona el repo y abre `index.html`:

```bash
git clone https://github.com/sappy666/chroma.git
cd chroma
# abre index.html en tu navegador
```

## ˚ Estructura

```
chroma/
├── index.html            ✦ estructura de la página
├── css/styles.css        ✧ estilos y temas claro / oscuro
├── js/app.js             ⋆ render del gradiente, destellos, historial, exportación
├── assets/               ˚ favicon, imagen para compartir y su imagen fuente
└── tools/
    ├── og.html           plantilla de la imagen para compartir
    └── build-assets.py   regenera og-image.jpg y los favicons
```

Para regenerar la imagen para compartir y los íconos (requiere Pillow y Edge o Chrome):

```bash
python tools/build-assets.py
```

<br>

<div align="center">

```
  ✧ ˚ ⋆ .  hecho con luz y grano por  . ⋆ ˚ ✧
```

**[@sappy.error](https://www.instagram.com/sappy.error/)** · [Behance](https://www.behance.net/macarenaramdohr) · [LinkedIn](https://www.linkedin.com/in/mramdohr/) · [Portafolio](https://portafolio-mramdohr.vercel.app/)

</div>
