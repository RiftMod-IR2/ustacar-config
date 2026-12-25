راهنمای جایگذاری و تغییر عکس خودروها و قطعات
================================================================

۱) عکس خودروها را در همین پوشه (public/images/) با این قالب نام‌گذاری قرار دهید:
   {model}_{condition}_1.jpg
   مثال:
   - public/images/tiba2_scrap_1.jpg
   - public/images/tiba2_used_1.jpg
   - public/images/tiba2_healthy_1.jpg
   - public/images/benz_s500_healthy_1.jpg

   وضعیت‌ها (condition):
   - healthy (سالم)
   - used (کارکرده)
   - scrap (اوراقی)

   به محض این که بازیکن خودروی داغون (scrap) را در گاراژ تعمیر کند، بازی به‌صورت خودکار عکس را به used و سپس healthy تغییر می‌دهد.

۲) عکس قطعات را در پوشه public/images/parts/ با این قالب قرار دهید:
   - اختصاصی مدل: {part}_{model}_{cond}.jpg  (مثال: engine_tiba2_new.jpg)
   - عمومی قطعه:  {part}_{cond}.jpg          (مثال: engine_new.jpg یا engine_used.jpg)

   شناسه‌های قطعات:
   engine, gearbox, clutch, brakes, suspension, battery, radiator, alternator, ac, tires
   وضعیت قطعه: new یا used
