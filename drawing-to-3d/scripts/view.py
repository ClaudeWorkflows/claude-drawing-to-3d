"""Pictures and export of build/model.pkl (made by kit.py).
python view.py clay|paint|wire VIEWS [--size 700x1000] [--samples 24] [--pose]     VIEWS: F Q q S s B H (front, three-quarter left/right, sides, back, head), e.g. FQSB
python view.py export [--texture 4096]                                             -> character.glb, character.blend, rig.json   (--build light for a lighter model)
"""
import argparse, json, math, os, pickle, sys, time
import bpy, numpy as np
from mathutils import Matrix, Vector
a = argparse.ArgumentParser(); a.add_argument('mode'); a.add_argument('views', nargs='?', default='F'); a.add_argument('--size', default='600x860'); a.add_argument('--samples', type=int, default=20); a.add_argument('--pose', action='store_true'); a.add_argument('--texture', type=int, default=4096); a.add_argument('--build', default='build'); a.add_argument('--out')
A = a.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else None); T0 = time.time(); D = A.build
M = pickle.load(open(f'{D}/model.pkl', 'rb')); H = M['height']; J = {k: np.array(v, float) for k, v in M['joints'].items()}; B = M['bones']
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = bpy.context.collection
def link(name, data): o = bpy.data.objects.new(name, data); col.objects.link(o); return o

def material(kind):
    r, me = M['kinds'][kind]; m = bpy.data.materials.new(kind); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me
    if A.mode in ('clay', 'wire'):
        b.inputs['Base Color'].default_value = (.42, .42, .43, 1); b.inputs['Roughness'].default_value = .6; b.inputs['Metallic'].default_value = 0
        if A.mode == 'wire': w = N.new('ShaderNodeWireframe'); w.use_pixel_size = True; w.inputs[0].default_value = .8; x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; L.new(w.outputs[0], x.inputs[0]); x.inputs[6].default_value = (.03, .16, .55, 1); x.inputs[7].default_value = (.9, .95, 1, 1); L.new(x.outputs[2], b.inputs['Base Color'])
        return m
    im = bpy.data.images.get('paint') or bpy.data.images.load(os.path.abspath(f'{D}/paint.png')); im.name = 'paint'; acc = None
    def scaled(sock, attr):
        t = N.new('ShaderNodeAttribute'); t.attribute_name = attr; s = N.new('ShaderNodeVectorMath'); s.operation = 'SCALE'; L.new(sock, s.inputs[0]); L.new(t.outputs['Fac'], s.inputs['Scale']); return s.outputs[0]
    def add(p, q):
        if p is None: return q
        s = N.new('ShaderNodeVectorMath'); L.new(p, s.inputs[0]); L.new(q, s.inputs[1]); return s.outputs[0]
    for i in range(3): u = N.new('ShaderNodeUVMap'); u.uv_map = f'u{i}'; t = N.new('ShaderNodeTexImage'); t.image = im; t.interpolation = 'Cubic'; t.extension = 'EXTEND'; L.new(u.outputs[0], t.inputs[0]); acc = add(acc, scaled(t.outputs[0], f'w{i}'))
    c = N.new('ShaderNodeAttribute'); c.attribute_name = 'base'; acc = add(acc, scaled(c.outputs['Color'], 'w3')); L.new(acc, b.inputs['Base Color'])
    if kind == 'glow': L.new(acc, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 3
    g = N.new('ShaderNodeRGBToBW'); L.new(acc, g.inputs[0]); u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .15; u.inputs['Distance'].default_value = H*.002; L.new(g.outputs[0], u.inputs['Height']); L.new(u.outputs[0], b.inputs['Normal']); m['acc'] = acc.node.name; return m

MT = {}; OB = []
for p in M['parts']:
    me = bpy.data.meshes.new(p['name']); me.from_pydata(p['v'].tolist(), [], p['f'].tolist()); me.shade_smooth(); MT[p['kind']] = MT.get(p['kind']) or material(p['kind']); me.materials.append(MT[p['kind']]); vi = p['f'].ravel()
    if A.mode in ('paint', 'export'):
        for i in range(3): me.uv_layers.new(name=f'u{i}').data.foreach_set('uv', p['uvs'][i][vi].astype(np.float32).ravel())
        for i in range(4): me.attributes.new(f'w{i}', 'FLOAT', 'POINT').data.foreach_set('value', p['w'][:, i].astype(np.float32))
        me.color_attributes.new('base', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.hstack([p['base'], np.ones((len(p['v']), 1))]).astype(np.float32).ravel())
    o = link(p['name'], me); OB.append(o)
    for i, b in enumerate(B):
        w = p['bw'][:, i]; k = np.flatnonzero(w > .004)
        if len(k): g = o.vertex_groups.new(name=b); [g.add([int(j)], float(w[j]), 'REPLACE') for j in k]

arm = bpy.data.armatures.new('rig'); rig = link('rig', arm); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
END = {'pelvis': 'spine', 'spine': 'chest', 'chest': 'neck', 'neck': 'head'}
for b, q in B.items():
    e = arm.edit_bones.new(b); e.head = J[b]; n = END.get(b) or next((c for c, r in B.items() if r == b), None); e.tail = J[n] if n else J[b]+(np.array([0, 0, H*.12]) if b == 'head' else np.array([0, -H*.08, -H*.01]) if b[:4] == 'foot' else (lambda d: d/np.linalg.norm(d)*H*.08)(J[b]-J['fore'+b[-1]])); e.roll = 0
    if q: e.parent = arm.edit_bones[q]
bpy.ops.object.mode_set(mode='OBJECT')
for o in OB: o.parent = rig; m = o.modifiers.new('rig', 'ARMATURE'); m.object = rig; m.use_deform_preserve_volume = False

def turn(b, axis, deg):      # axis in world directions
    pb = rig.pose.bones[b]; R = pb.bone.matrix_local.to_3x3(); pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (R.inverted()@Matrix.Rotation(math.radians(deg), 3, Vector(axis))@R).to_quaternion()
if A.pose:                   # a big step with bent arms: shows bad weights at once
    for s, k in (('L', 1), ('R', -1)): turn('thigh'+s, (1, 0, 0), -48 if k > 0 else 24); turn('shin'+s, (1, 0, 0), 58 if k > 0 else 40); turn('arm'+s, (1, 0, 0), 40*k); turn('fore'+s, (1, 0, 0), -80)
    turn('spine', (0, 0, 1), 10); turn('head', (0, 0, 1), -25)

def unfold(me, gap=5):
    """flat pieces for the picture that is painted onto the model: every piece is seen from one of six sides, few pieces, no crumbs"""
    from scipy.sparse import coo_matrix, diags; from scipy.sparse.csgraph import connected_components
    n, m = len(me.vertices), len(me.polygons); v = np.empty(n*3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3).astype(float); f = np.empty(m*3, np.int32); me.loops.foreach_get('vertex_index', f); f = f.reshape(-1, 3)
    c = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]]); T = coo_matrix((np.ones(m*3), (f.ravel(), np.repeat(np.arange(m), 3))), (n, m)).tocsr(); soft = T.T@T; soft = diags(1/np.asarray(soft.sum(1)).ravel())@soft
    for _ in range(12): c = soft@c
    c /= np.linalg.norm(c, axis=1)[:, None]+1e-20; one = np.maximum(np.hstack([c, -c]), 0)**6
    for _ in range(14): one = soft@one; k = one.argmax(1); one = .5*one+.5*np.eye(6)[k]*one.sum(1)[:, None]
    e = np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); key = e[:, 0].astype(np.int64)*n+e[:, 1]; o = np.argsort(key, kind='stable'); fc = np.tile(np.arange(m), 3)[o]; same = np.flatnonzero(key[o][1:] == key[o][:-1]); a, b = fc[same], fc[same+1]
    for _ in range(8):                      # crumbs join the piece next to them
        q = k[a] == k[b]; N, lab = connected_components(coo_matrix((np.ones(q.sum()), (a[q], b[q])), (m, m)), False); size = np.bincount(lab, minlength=N); w = ~q; x, y = np.r_[a[w], b[w]], np.r_[b[w], a[w]]; t = (size[lab[x]] < 160) & (size[lab[y]] > size[lab[x]])
        if not t.any(): break
        to = np.full(N, -1); to[lab[x[t]]] = k[y[t]]; g = to[lab] >= 0; k = k.copy(); k[g] = to[lab][g]
    q = k[a] == k[b]; N, lab = connected_components(coo_matrix((np.ones(q.sum()), (a[q], b[q])), (m, m)), False); ax = k % 3; P = v[f]; h = np.array([1, 0, 0])[ax]; p = np.stack([np.take_along_axis(P, np.broadcast_to(h[:, None, None], (m, 3, 1)), 2)[..., 0], np.take_along_axis(P, np.broadcast_to(np.array([2, 2, 1])[ax][:, None, None], (m, 3, 1)), 2)[..., 0]], -1)
    lo = np.full((N, 2), 1e9); hi = -lo; [np.minimum.at(lo, lab, p[:, i]) for i in range(3)]; [np.maximum.at(hi, lab, p[:, i]) for i in range(3)]; d = hi-lo; order = np.argsort(-d[:, 1]); at = np.zeros((N, 2)); R = A.texture; s0, s1 = 0., 20*R/H
    def place(s):
        x = y = gap; row = 0
        for i in order:
            w_, h_ = d[i]*s+gap*2
            if x+w_ > R: x = gap; y += row; row = 0
            if x+w_ > R or y+h_ > R: return False
            at[i] = x, y; x += w_; row = max(row, h_)
        return True
    for _ in range(26): s = (s0+s1)/2; s0, s1 = (s, s1) if place(s) else (s0, s)
    place(s0); print(f'{N} pieces, {s0/1000:.2f} pixels per mm'); return ((p-lo[lab][:, None])*s0+at[lab][:, None])/R

def sizes():
    """how thick he is around every bone, so that the walking engine knows his body"""
    V = np.vstack([p['v'] for p in M['parts']]); W = np.vstack([p['bw'] for p in M['parts']]); o = {}
    for i, b in enumerate(B):
        q = V[W[:, i] > .6]
        if len(q) < 20: continue
        ch = next((c for c in B if B[c] == b), None); r = None
        if b[:-1] in ('arm', 'fore', 'thigh', 'shin', 'hand'):
            d = J[ch]-J[b] if ch else J[b]-J[B[b]]; d /= np.linalg.norm(d); w = q-J[b]; r = float(np.median(np.linalg.norm(w-(w@d)[:, None]*d, axis=1)))
        o[b] = dict(lo=np.percentile(q, 3, 0), hi=np.percentile(q, 97, 0), r=r)
    return o

if A.mode != 'export':
    def lamp(loc, tgt, e, sz, c=(1, 1, 1)): l = bpy.data.lights.new('l', 'AREA'); l.size = sz*H; l.energy = e*H*H; l.color = c; o = link('l', l); o.location = Vector(loc)*H; o.rotation_euler = (Vector(tgt)*H-o.location).to_track_quat('-Z', 'Y').to_euler(); o.parent = piv
    piv = link('lamps', None); lamp((-1.1, -1.5, 1.6), (0, 0, .6), 46, .6, (1, .96, .9)); lamp((1.4, -1, .9), (0, 0, .55), 12, .8, (.8, .9, 1)); lamp((.8, 1.3, 1.5), (0, 0, .6), 42, .5, (.85, .92, 1))
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .78, .82, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .45
    fm = bpy.data.meshes.new('floor'); R = 30*H; fm.from_pydata([(-R, -R, 0), (R, -R, 0), (R, R, 0), (-R, R, 0)], [], [(0, 1, 2, 3)]); fl = link('floor', fm); m = bpy.data.materials.new('floor'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.62, .62, .62, 1); fm.materials.append(m)
    cam = bpy.data.cameras.new('c'); co = link('c', cam); sc.camera = co; W, Hh = map(int, A.size.split('x')); r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = A.samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4; r.resolution_x, r.resolution_y = W, Hh; sc.view_settings.view_transform = 'Standard'; files = []
    for v in A.views:
        deg = {'F': 0, 'Q': -38, 'q': 38, 'S': -90, 's': 90, 'B': 180, 'H': -18}[v]; piv.rotation_euler[2] = math.radians(deg); t = Vector((0, 0, H*.5)); d = 3.2*H; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36; cam.lens = 36*d/(1.16*H)
        if v == 'H': t = Vector((0, 0, (J['head'][2]+H)/2)); d = 2*H; cam.lens = 36*d/((H-J['head'][2])*1.9)
        g = math.radians(deg); co.location = t+Vector((math.sin(g)*d, -math.cos(g)*d, .10*H)); co.rotation_euler = (t-co.location).to_track_quat('-Z', 'Y').to_euler(); f = os.path.abspath(f'{D}/{A.mode}{"_pose" if A.pose else ""}_{v}_{ord(v)}.png'); r.filepath = f; bpy.ops.render.render(write_still=True); files.append(f)
    from PIL import Image
    S = Image.new('RGB', (W*len(files), Hh)); [S.paste(Image.open(f).convert('RGB'), (i*W, 0)) for i, f in enumerate(files)]; out = A.out or f'{D}/{A.mode}{"_pose" if A.pose else ""}.png'; S.save(out); [os.remove(f) for f in files]; print('saved', out, f'{time.time()-T0:.0f} s')
else:
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in OB]; bpy.context.view_layer.objects.active = OB[0]; bpy.ops.object.join(); o = bpy.context.active_object; o.name = M['name']; me = o.data
    uv = me.uv_layers.new(name='UVMap'); me.uv_layers.active = uv; uv.active_render = True; uv.data.foreach_set('uv', unfold(me).astype(np.float32).ravel()); print(f'unfolded {time.time()-T0:.0f} s', flush=True)
    im = bpy.data.images.new('character', A.texture, A.texture); em = {}
    for m in me.materials:
        N = m.node_tree.nodes; L = m.node_tree.links; e = N.new('ShaderNodeEmission'); L.new(N[m['acc']].outputs[0], e.inputs[0]); L.new(e.outputs[0], N['Material Output'].inputs[0]); t = N.new('ShaderNodeTexImage'); t.image = im; N.active = t
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.render.bake.margin = 6; mod = o.modifiers['rig']; mod.show_render = False; bpy.ops.object.bake(type='EMIT'); mod.show_render = True; print(f'painted {time.time()-T0:.0f} s', flush=True)
    im.filepath_raw = os.path.abspath(f'{D}/character.jpg'); im.file_format = 'JPEG'; sc.render.image_settings.quality = 92; im.save(); im.pack()
    for i, m in enumerate(list(me.materials)):
        r, mt = M['kinds'][m.name]; n = bpy.data.materials.new(m.name+' '); n.use_nodes = True; N = n.node_tree.nodes; L = n.node_tree.links; b = N['Principled BSDF']; t = N.new('ShaderNodeTexImage'); t.image = im; L.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = mt
        if m.name == 'glow': L.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 2
        me.materials[i] = n
    for k in [u.name for u in me.uv_layers if u.name != 'UVMap']: me.uv_layers.remove(me.uv_layers[k])
    for k in ('w0', 'w1', 'w2', 'w3', 'base'): x = me.attributes.get(k); x and me.attributes.remove(x)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f'{D}/character.blend'), compress=True)
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=os.path.abspath(f'{D}/character.glb'), use_selection=True, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=90, export_yup=True, export_animations=False, export_skins=True, export_influence_nb=4)
    c = lambda p: [round(float(x), 5) for x in (p[0], p[2], -p[1])]; z = sizes()
    def bone(b, q):
        o = dict(name=b, parent=q, p=c(J[b]))
        if b in z: l, h = z[b]['lo'], z[b]['hi']; o.update(lo=c((l[0], h[1], l[2])), hi=c((h[0], l[1], h[2])), r=z[b]['r'] and round(z[b]['r'], 5))
        return o
    json.dump(dict(name=M['name'], height=H, bones=[bone(b, q) for b, q in B.items()]), open(f'{D}/rig.json', 'w'), indent=1)
    for f in ('character.glb', 'character.blend', 'rig.json'): print(f, f'{os.path.getsize(f"{D}/{f}")/1e6:.1f} MB')
    print(f'done {time.time()-T0:.0f} s')
