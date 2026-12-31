import sys; sys.path.insert(0, '../scripts')
from kit import *
C = Character('Lighthouse keeper', 1.40, 'front.png', 'side.png', 'back.png', side_faces='left')
x, y, z = C.x, C.y, C.z
A = y(458)
C.joints(pelvis=(500, 860), spine=(500, 760), chest=(500, 640), neck=(500, 500), head=(500, 430, y(470)), armL=(645, 535, A), foreL=(734, 685, A), handL=(808, 812, A),
         thighL=(577, 880, A), shinL=(580, 1080, A), footL=(585, 1270, A))
C.measuring()
# --- trousers and boots
leg = C.tube((502, 850, 690, 1125), side=(380, 535)).on('pelvis', 'thighL', 'shinL')
hips = C.tube([(800, 350, 650), (860, 342, 658), (905, 340, 660)], side=[(690, 385, 530), (780, 385, 530)]).on('pelvis')
C.part('trousers', leg.blend(leg.mirror(), .006).blend(hips, .03), relief=.05)
boot = C.hull((500, 1132, 700, 1331), (285, 960, 540, 1121), round=.05).on('footL', 'shinL')
cuff = C.tube([(1096, 497, 688), (1144, 499, 684)], side=[(928, 383, 532), (972, 385, 532)]).grow(.003).on('shinL')
sole = C.hull((500, 1298, 700, 1331), (285, 1090, 540, 1121), round=.006, inflate=.004).on('footL')
for n, s_, k in (('boot', boot, 'rubber'), ('boot cuff', cuff, 'cloth'), ('sole', sole, 'rubber')): o = [(400, 1220)] if n != 'boot cuff' else [(400, 1120)]; C.part(n+' L', s_, k, only=o); C.part(n+' R', s_.mirror(), k, only=o)
# --- raincoat
body = C.tube([(462, 385, 615), (490, 356, 644), (530, 340, 660), (600, 316, 684), (700, 292, 708), (800, 278, 722), (876, 278, 722)],
              side=[(420, 440, 530), (450, 385, 535), (480, 352, 545), (550, 312, 566), (650, 293, 582), (700, 297, 583), (742, 312, 578)], power=2.4).on('pelvis', 'spine', 'chest')
arm = C.limb('armL', 'foreL', 'handL', r=[.064, .063, .062])
C.part('coat', body.blend(arm, .03).blend(arm.mirror(), .03), relief=.05, only=[(420, 640), (300, 830), (640, 850), ('S', 330, 700)])
C.part('hem', body.grow(.007).slab(z(878), z(848)), bones=('pelvis',))
a, b = C.J['foreL'], C.J['handL']; cuff = rod(a+(b-a)*.72, a+(b-a)*1.02, .076, .008).on('foreL'); C.part('cuff L', cuff, only=[(420, 640), (640, 850)]); C.part('cuff R', cuff.mirror(), only=[(420, 640), (640, 850)])
for n, q in (('L', 1), ('R', -1)):
    m = lambda o: [(500+q*(px-500), py) for px, py in o]
    C.pad('pocket '+n, m([(545, 748), (670, 735), (674, 826), (548, 838)]), .016, on='coat'); C.pad('flap '+n, m([(541, 742), (674, 728), (676, 758), (542, 772)]), .012, on='pocket '+n)
for i, py in enumerate((600, 675)): C.pad(f'toggle {i}', (462, py-11, 538, py+11), .014, on='coat', kind='leather')
C.pad('collar', [(312, 488), (430, 522), (548, 488), (541, 446), (430, 440), (319, 446)], .016, on='coat', view='B')
# --- hands
h = C.J['handL']; p = lambda px, py, dy: (x(px), h[1]+dy, z(py))
hand = ball(p(838, 868, 0), (.060, .050, .062)).blend(rope([(*p(822, 818, 0), .046), (*p(835, 850, 0), .05)]), .02)
for i in range(4): dy = -.036+.024*i; hand = hand.blend(rope([(*p(858, 880, dy), .021), (*p(866-abs(i-1.5)*4, 925, dy), .0185), (*p(842, 938, dy), .016)]), .006)
hand = hand.grow(.008).blend(rope([(*p(800, 850, -.012), .027), (*p(775, 878, -.02), .022), (*p(768, 903, -.02), .019)]), .012).on('handL')
C.part('hand L', hand, 'skin', colour=(231, 170, 134), step=.004); C.part('hand R', hand.mirror(), 'skin', colour=(231, 170, 134), step=.004)
# --- head
head = dict(bones='head'); fy = y(462)
C.part('head', ball((0, fy, z(335)), (.147, .138, .135), 2.4), 'skin', paint='F', **head)
C.part('neck', C.loft([(z(520), 0, .075, y(470), .07), (z(400), 0, .08, y(470), .075)]).on('neck'), 'skin', colour=(232, 169, 131))
for n, q in (('L', 1), ('R', -1)):
    C.part('ear '+n, ball((q*(x(640)), y(465), z(327)), (.020, .030, .037)), 'skin', paint='FS', **head)
    C.part('eye '+n, ball((q*x(548), y(366), z(314)), (.0150, .009, .0150)), 'eye', paint='F', step=.002, **head)
    C.part('brow '+n, rope([(q*x(519), y(359), z(287), .008), (q*x(548), y(361), z(280), .011), (q*x(580), y(370), z(287), .007)]), 'hair', colour=(244, 239, 230), step=.003, **head)
C.part('nose', ball((0, y(352), z(352)), (.043, .036, .039)), 'skin', paint='F', step=.0035, **head)
beard = C.tube([(372, 364, 636), (420, 361, 639), (470, 370, 630), (520, 402, 598), (555, 440, 560), (575, 465, 535), (590, 485, 515)],
               side=[(334, 345, 500), (374, 337, 500), (415, 339, 490), (456, 334, 470), (484, 326, 440), (500, 328, 420), (513, 336, 405)], power=2.1)
burn = rope([(x(634), y(440), z(335), .020), (x(634), y(430), z(375), .030)])
C.part('beard', beard.blend(burn, .02).blend(burn.mirror(), .02), 'hair', paint='FS', relief=.05, **head)
C.part('back hair', C.tube([(280, 372, 628), (380, 370, 630), (470, 376, 624)], side=[(270, 435, 556), (350, 435, 557), (425, 470, 557)], power=2.6), 'hair', paint='SB', relief=.05, **head)
# --- hat
crown = C.tube([(90, 460, 540), (96, 425, 575), (110, 396, 604), (150, 361, 639), (200, 347, 653), (262, 342, 658)], side=[(103, 435, 480), (108, 405, 510), (120, 388, 527), (153, 362, 554), (194, 349, 567), (245, 342, 574)], power=2.1)
C.part('hat', crown, **head)
f0, f1 = y(287), y(648); cy, ry, rx = (f0+f1)/2, (f1-f0)/2, x(719)
def brim(p):
    r = np.sqrt((p[..., 0]/rx)**2+((p[..., 1]-cy)/ry)**2); back = np.clip(p[..., 1]/.25, 0, 1)**3; mid = z(240)-(np.clip(r-.55, 0, 2)/.45)**1.35*(.050+.085*back)
    q = np.stack([np.abs(p[..., 2]-mid)-.004-.008*back, (r-.985)*rx], -1); return np.linalg.norm(np.maximum(q, 0), axis=-1)+np.minimum(q.max(-1), 0)-.005
C.part('brim', Shape(brim, (-rx, f0, z(392)), (rx, f1, z(232))), step=.004, only=[(420, 200), (420, 255)], **head)
C.finish()
