# VeneFlow — Catálogo Web Multimoneda BCV + OCR

Plataforma web e-commerce diseñada para comercios que venden por WhatsApp, con actualización automática de precios en Bolívares según la tasa BCV oficial y lectura inteligente de comprobantes de pago.

**Demo en vivo:** https://veneflow.vercel.app

## Características principales
- **Tasa BCV en vivo:** Sincronización automática con la API oficial (`dolarapi.com`) y conversión instantánea USD/Bs en todo el catálogo.
- **Checkout Multimetodo:** Soporte para Pago Móvil (copia de datos en 1 clic), Binance Pay (USDT) y Efectivo ($), con generación automática de resumen por WhatsApp.
- **Lector OCR de comprobantes:** Extracción de número de referencia directamente en el navegador usando `Tesseract.js`.
- **Panel Administrativo:** Gestión de inventario, actualización de stock al confirmar pedidos, tablero de órdenes con verificación de comprobantes y configuración de tienda.
- **Persistencia en la nube:** Integración REST con **Supabase (PostgreSQL)** y respaldo automático en `localStorage`.
- **Demos dinámicas por URL:** Personalización automática de marca, colores y catálogo vía parámetros (`?demo=...` o `?nombre=...`).

## Stack Tecnológico
- HTML5, CSS3, Tailwind CSS
- JavaScript (ES6+)
- Supabase (PostgreSQL REST API)
- Tesseract.js (OCR en cliente)
- Vercel
