from PIL import Image

src = "/mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom/public/skies-logo.webp"
im = Image.open(src).convert("RGBA")
w, h = im.size
s = min(w, h)
left = (w - s) // 2
sq = im.crop((left, 0, left + s, s))

sq.resize((512, 512), Image.LANCZOS).save("/mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom/public/skies-icon.png")
sq.resize((256, 256), Image.LANCZOS).save("/mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom/build/icon.png")

ico_sizes = [(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
sq.save("/mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom/public/favicon.ico", format="ICO", sizes=ico_sizes)
sq.save("/mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom/build/icon.ico", format="ICO", sizes=ico_sizes)
print("ICONS_GENERATED_OK")
