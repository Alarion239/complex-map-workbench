  // ---------------- the deeper mesh of the parked whole plane (#3497) ----------------
  // The steps view's whole plane at rest (SV_ALL, '__svAll', role SV) is meshed by the sheet key, front sheets first, and
  // a mesh that ends on its map evaluations or its nodes leaves the sheets past its last key pending. Where one of those
  // lies in front, the outer ring's own frontmost sheet fills the pixels: a far one, as the ring holds no point inside its
  // inner circle. So once that mesh is drawn on a parked frame (a still map on the screen: no glide, play, scrub or swipe,
  // no stand-in for another map's programs, no off-screen frame), one deeper mesh of the same content is meshed in the
  // idle slices after every other wanted job, with the export's budget (SM_DEEP_WORK times the map evaluations,
  // SM_DEEP_NODES times the nodes), and replaces it when it publishes. Its key is the mesh's and SM_DEEP_KEY; a deeper mesh
  // that ends partial too is not followed by another. Its leaves that the first mesh finalised are refined by the same
  // decisions, so the swap changes only the pixels under the first mesh's pending leaves. Motion stops it: a slice after
  // the view moves, or its slot wants another mesh, it is cancelled, and it never publishes then. Under the live nodes'
  // bound it is the first job dropped. 02-gpu-regions.js's smFor, smRequest, smPump and smFinish call these.
  const SM_DEEP_KEY = '*', SM_DEEP_WORK = 4, SM_DEEP_NODES = 1.5;
  // the deeper mesh's key for smFor's draw of shape s (content key ck, need why; linkOf: smFor's), or null
  const smDeepKey = (s, role, ck, why, linkOf) => (s.id === SV_ALL.id && role === 'SV' && why !== 'linking' && !linkOf && !offRender && !svGliding() ? ck + SM_DEEP_KEY : null);
  // whether smFor's published mesh e, drawn for the deeper key dk, asks for its deeper mesh: a partial mesh that is not one
  const smDeepWanted = (e, dk) => !!dk && e.ck + SM_DEEP_KEY === dk && !!e.info.partial && (e.info.budgetWhy === 'work' || e.info.budgetWhy === 'nodes');
  // a job's budget factors (work, nodes): the deeper mesh's, else 1
  const smDeepScale = (fine) => (fine === 'deep' ? [SM_DEEP_WORK, SM_DEEP_NODES] : [1, 1]);
  // whether smRequest's new job is a deeper one, counted in sm.stats.deep
  const smDeepJob = (fine) => fine === 'deep' && ++sm.stats.deep > 0;
  // whether a deeper job stops (smPump, before each slice) or does not publish (smFinish): the view has moved, or its slot
  // wants another mesh
  const smDeepStale = (job) => !!job.deep && (svGliding() || interacting() || sm.want.get(job.slot) !== job.key);
