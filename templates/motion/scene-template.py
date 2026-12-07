# P.AXIS 모션 장면 원본 틀(Blender Python) — 시범 v0
# 상태: 2026-11-19 시범 장면에서 시작한 틀. 품질은 아직 기준 미달(알려진 문제는 같은 폴더 README.md).
# 쓰는 법: 프로젝트 03-design/motion/<이름>/scene.py로 복사해 장면 설계 메모(scene.md)에 맞게 물체·색·움직임을 바꾼다.
# 기준: skills/design/references/motion.md

# P.AXIS 시범 모션 장면 — "6단계가 코어로 모이는 흐름"
# 원본은 이 스크립트다(.blend는 결과물). 실행:
#   blender -b --factory-startup -P scene.py -- --out frames --res 960 --frames 0,60,120 --samples 32
#   blender -b --factory-startup -P scene.py -- --out frames --res 1920 --all --samples 64
# 기준: agency-library/skills/design/references/motion.md (빛·재질·구성·절제, 5~8초 반복)
import bpy, math, sys, os, argparse, time
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--out', default='frames')
ap.add_argument('--res', type=int, default=960)
ap.add_argument('--frames', default='0,60,120')
ap.add_argument('--all', action='store_true')
ap.add_argument('--samples', type=int, default=32)
ap.add_argument('--blend', default='')
ap.add_argument('--debug', default='')   # 시험용: no-rt,no-gi,no-shadow,top
args = ap.parse_args(argv)

FPS, LOOP = 30, 180            # 6초 반복
TAU = math.tau
# P.AXIS 토큰(선형 색으로 변환해서 씀)
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)
VIOLET = srgb('#6D28D9'); VIOLET_L = srgb('#8B5CF6'); CYAN = srgb('#1FB6E0'); NAVY = srgb('#070A1F'); STEEL = srgb('#151A33')

# ---------- 초기화 ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = FPS; sc.frame_start = 0; sc.frame_end = LOOP - 1
for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
    try: sc.render.engine = eng; break
    except TypeError: pass
ee = sc.eevee
for k, v in (('taa_render_samples', args.samples), ('use_raytracing', True), ('use_shadows', True), ('use_volumetric_shadows', False), ('volumetric_tile_size', '8'), ('fast_gi_method', 'GLOBAL_ILLUMINATION')):
    try: setattr(ee, k, v)
    except Exception as e: print('eevee 설정 건너뜀', k, e)
for k, v in (('resolution_scale', '1'), ('use_denoise', True)):
    try: setattr(ee.ray_tracing_options, k, v)
    except Exception as e: print('광선 설정 건너뜀', k, e)
for k, v in (('fast_gi_resolution', '1'), ('use_fast_gi', True)):
    try: setattr(ee, k, v)
    except Exception as e: print('GI 설정 건너뜀', k, e)
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
sc.view_settings.exposure = 0.0
sc.render.resolution_x = args.res; sc.render.resolution_y = round(args.res * 9 / 16); sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'; sc.render.film_transparent = False

# ---------- 재질 ----------
def mat(name, base=(0.02, 0.02, 0.04, 1), rough=0.5, metal=0.0, emit=None, strength=0.0, trans=0.0, ior=1.45, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = base
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if trans:
        b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
        for k in ('use_raytrace_refraction',):
            if hasattr(m, k): setattr(m, k, True)
        if hasattr(m, 'surface_render_method'): m.surface_render_method = 'BLENDED' if False else 'DITHERED'
    if coat: b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = emit; b.inputs['Emission Strength'].default_value = strength
    return m

M_BASE = mat('무광 받침', base=STEEL, rough=0.45, metal=0.6, coat=0.3)
M_GLASS = mat('유리', base=(0.85, 0.88, 1.0, 1), rough=0.12, trans=1.0, ior=1.45)
M_CORE = mat('코어 발광', base=VIOLET, rough=0.3, emit=VIOLET_L, strength=5.0)
M_NODE_TOP = mat('노드 발광', base=CYAN, rough=0.3, emit=CYAN, strength=2.5)
M_LINE = mat('선 발광', base=(0, 0, 0, 1), emit=CYAN, strength=2.0)
M_PULSE = mat('흐르는 점', base=(0, 0, 0, 1), emit=(0.75, 0.9, 1.0, 1), strength=40.0)

# 바닥: 어두운 반사면 + 격자 선(벽돌 무늬의 줄눈을 발광으로)
ground = bpy.data.materials.new('바닥'); ground.use_nodes = True
nt = ground.node_tree; N = nt.nodes; L = nt.links
bsdf = N.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value = NAVY; bsdf.inputs['Roughness'].default_value = 0.32; bsdf.inputs['Metallic'].default_value = 0.2
br = N.new('ShaderNodeTexBrick'); br.offset = 0.0; br.squash = 1.0
br.inputs['Scale'].default_value = 1.2; br.inputs['Mortar Size'].default_value = 0.006; br.inputs['Mortar Smooth'].default_value = 0.2
br.inputs['Color1'].default_value = (0, 0, 0, 1); br.inputs['Color2'].default_value = (0, 0, 0, 1); br.inputs['Mortar'].default_value = (1, 1, 1, 1)
tc = N.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], br.inputs['Vector'])
# 가운데서 멀어질수록 격자를 흐리게(깊이감)
grad = N.new('ShaderNodeTexGradient'); grad.gradient_type = 'SPHERICAL'
mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.15, 0.15, 0.15)
L.new(tc.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], grad.inputs['Vector'])
mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
L.new(br.outputs['Fac'], mul.inputs[0]); L.new(grad.outputs['Fac'], mul.inputs[1])
mul2 = N.new('ShaderNodeMath'); mul2.operation = 'MULTIPLY'; mul2.inputs[1].default_value = 0.45
L.new(mul.outputs[0], mul2.inputs[0])
bsdf.inputs['Emission Color'].default_value = CYAN
L.new(mul2.outputs[0], bsdf.inputs['Emission Strength'])

# ---------- 물체 ----------
def box(name, size, loc, m, bevel=0.04, seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = o.modifiers.new('베벨', 'BEVEL'); bv.width = bevel; bv.segments = seg; bv.limit_method = 'ANGLE'
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); g = bpy.context.active_object; g.name = '바닥'; g.data.materials.append(ground)

# 가운데: 3층 받침 + 유리 큐브 + 발광 코어
box('받침1', (2.6, 2.6, 0.22), (0, 0, 0.11), M_BASE, 0.05)
box('받침2', (2.0, 2.0, 0.22), (0, 0, 0.33), M_BASE, 0.05)
box('빛띠', (2.08, 2.08, 0.03), (0, 0, 0.235), M_NODE_TOP, 0.01, 2)
glass = box('유리 큐브', (1.4, 1.4, 1.4), (0, 0, 1.17), M_GLASS, 0.08, 4)
core = box('코어', (0.62, 0.62, 0.62), (0, 0, 1.17), M_CORE, 0.1, 4)

# 6단계 노드(둘레) + 코어로 가는 선
nodes, lines = [], []
R = 4.3
for i in range(6):
    a = TAU * i / 6 + TAU / 12
    p = Vector((math.cos(a) * R, math.sin(a) * R, 0))
    box(f'노드{i + 1}', (0.7, 0.7, 0.26), (p.x, p.y, 0.13), M_BASE, 0.04)
    box(f'노드{i + 1} 윗면', (0.46, 0.46, 0.05), (p.x, p.y, 0.285), M_NODE_TOP, 0.015, 2)
    # 선: 노드 → 받침 가장자리
    start = p * (1 - 0.45 / R); end = p * (1.35 / R)
    mid = (start + end) / 2; ln = (start - end).length
    o = box(f'선{i + 1}', (ln, 0.05, 0.012), (mid.x, mid.y, 0.008), M_LINE, 0)
    o.rotation_euler[2] = a
    nodes.append(p); lines.append((start, end))

# 흐르는 점: 선마다 2개, 서로 다른 위상
pulses = []
for i, (s, e) in enumerate(lines):
    for k in range(2):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, segments=16, ring_count=8, location=s)
        o = bpy.context.active_object; o.name = f'점{i + 1}-{k + 1}'; o.data.materials.append(M_PULSE)
        o.scale = (2.2, 1, 1); o.rotation_euler[2] = math.atan2(e.y - s.y, e.x - s.x)
        pulses.append((o, s, e, (i / 6 + k / 2) % 1.0))

# ---------- 빛(3점 + 발광) ----------
def area(name, loc, rot, energy, color, size):
    d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.color = color[:3]; d.size = size
    o = bpy.data.objects.new(name, d); o.location = loc; o.rotation_euler = rot; sc.collection.objects.link(o); return o
def aim(o, target=(0, 0, 0.8)):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()
k = area('주광', (-5, -6, 8), (0, 0, 0), 900, (0.80, 0.86, 1.0), 4); aim(k)
f = area('보조광', (7, -3, 3), (0, 0, 0), 180, (0.55, 0.45, 1.0), 6); aim(f)
r = area('윤곽광', (2, 8, 5), (0, 0, 0), 700, VIOLET_L, 3); aim(r)
pl = bpy.data.lights.new('코어 빛', 'POINT'); pl.energy = 220; pl.color = VIOLET_L[:3]; pl.shadow_soft_size = 0.4
plo = bpy.data.objects.new('코어 빛', pl); plo.location = (0, 0, 1.17); sc.collection.objects.link(plo)

# 월드: 어두운 남색
w = bpy.data.worlds.new('월드'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.004, 0.006, 0.022, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0

# ---------- 카메라(망원, 아이소메트릭에 가까운 각도, 초점 흐림) ----------
cd = bpy.data.cameras.new('카메라'); cd.lens = 70; cd.sensor_width = 36
cd.dof.use_dof = True; cd.dof.aperture_fstop = 2.2
cam = bpy.data.objects.new('카메라', cd); sc.collection.objects.link(cam); sc.camera = cam
fo = bpy.data.objects.new('초점', None); fo.location = (0, 0, 0.9); sc.collection.objects.link(fo); cd.dof.focus_object = fo
CAM_R, CAM_H, CAM_A = 21.0, 13.5, math.radians(-38)

# ---------- 후처리: 블룸(컴포지터 글레어) ----------
def setup_bloom():
    # Blender 5.x: 컴포지터는 노드 그룹(sc.compositing_node_group), 글레어 설정은 입력 소켓(Type·Quality 메뉴 등)
    ng = bpy.data.node_groups.new('합성', 'CompositorNodeTree')
    rl = ng.nodes.new('CompositorNodeRLayers'); gl = ng.nodes.new('CompositorNodeGlare')
    out = ng.nodes.new('NodeGroupOutput')
    ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    try:
        gl.inputs['Type'].default_value = 'Bloom'; gl.inputs['Quality'].default_value = 'High'
        for name, v in (('Threshold', 1.0), ('Smoothness', 0.3), ('Strength', 0.45), ('Size', 0.6), ('Saturation', 1.0)):
            gl.inputs[name].default_value = v
        ng.links.new(rl.outputs['Image'], gl.inputs['Image']); ng.links.new(gl.outputs['Image'], out.inputs[0])
        print('블룸: 컴포지터 글레어(Bloom) 적용')
    except Exception as e:
        ng.links.new(rl.outputs['Image'], out.inputs[0])   # 블룸 없이라도 화면은 나오게
        print('블룸 설정 실패(블룸 없이 진행):', e)
    sc.compositing_node_group = ng
setup_bloom()

# ---------- 움직임(모두 LOOP 주기 함수 → 처음=끝) ----------
def pose(fr):
    t = fr / LOOP
    # 1) 코어 맥동(한 주기 2번, 부드럽게)
    s = 0.5 - 0.5 * math.cos(TAU * 2 * t)
    M_CORE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 4 + 4 * s
    pl.energy = 160 + 140 * s
    # 2) 흐르는 점: 선을 따라 노드→코어, 시작·끝에서 서서히 나타나고 사라짐(한 주기 1번)
    for o, a, b, ph in pulses:
        u = (t + ph) % 1.0
        o.location = a.lerp(b, u); o.location.z = 0.03
        fade = math.sin(math.pi * u) ** 1.5
        sz = 0.15 + 0.85 * fade; o.scale = (2.2 * sz, sz, sz)
    # 3) 카메라: 아주 느린 좌우 흔들림(±2.5°)
    ang = CAM_A + math.radians(2.5) * math.sin(TAU * t)
    cam.location = (math.sin(ang) * CAM_R, -math.cos(ang) * CAM_R, CAM_H)
    cam.rotation_euler = (Vector((0, 0, 0.75)) - cam.location).to_track_quat('-Z', 'Y').to_euler()

DBG = set(x for x in args.debug.split(',') if x)
if 'no-rt' in DBG: ee.use_raytracing = False
if 'no-gi' in DBG: ee.use_fast_gi = False
if 'no-shadow' in DBG: ee.use_shadows = False
for o in sc.objects:
    if o.name.startswith('선'): print('선 위치', o.name, tuple(round(x, 2) for x in o.location), round(math.degrees(o.rotation_euler[2])), tuple(round(x, 2) for x in o.dimensions))
os.makedirs(args.out, exist_ok=True)
frames = range(LOOP) if args.all else [int(x) for x in args.frames.split(',')]
for fr in frames:
    t0 = time.time()
    sc.frame_set(fr); pose(fr)
    if 'top' in DBG:
        cam.location = (0, 0, 30); cam.rotation_euler = (0, 0, 0); cd.dof.use_dof = False
    sc.render.filepath = os.path.join(os.path.abspath(args.out), f'f{fr:04d}.png')
    bpy.ops.render.render(write_still=True)
    print(f'프레임 {fr} 완료 {time.time() - t0:.1f}초', flush=True)
if args.blend:
    pose(0); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.blend))
