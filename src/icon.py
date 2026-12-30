from PIL import Image, ImageDraw
im = Image.new("RGBA", (256,256))
d = ImageDraw.Draw(im)
d.rounded_rectangle((1,1,254,254), 58, fill="#156f60")
d.polygon([(44,184),(44,72),(68,72),(107,121),(145,72),(168,72),(168,184),(139,184),(139,120),(107,160),(74,120),(74,184)], fill="#ffffff")
d.polygon([(182,74),(212,74),(212,153),(197,177),(182,153)], fill="#98e1bc")
im.save("src/app.ico",sizes=[(i,i) for i in (16,24,32,48,64,128,256)])
