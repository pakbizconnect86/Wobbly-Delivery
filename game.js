(() => {
  "use strict";
  const canvas = document.getElementById("renderCanvas");
  const $ = (id) => document.getElementById(id);
  const engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer:false, stencil:true, antialias:true });
  engine.setHardwareScalingLevel(Math.min(1.5, Math.max(1, window.devicePixelRatio || 1)));
  const state = { mode:"menu", speed:0, x:0, z:0, coins:0, time:0, parcel:false, damage:0, boost:100, score:0, keys:{}, touch:{}, lastToast:0 };
  let scene, bike, bikeBody, bikeImpostor, rider, parcelMesh, camera, coins=[], hazards=[], wheels=[], pickup, destination, routeLength=155, startTime=0, lastFrame=0;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mat=(name,color,emissive=null)=>{const m=new BABYLON.StandardMaterial(name,scene);m.diffuseColor=BABYLON.Color3.FromHexString(color);if(emissive)m.emissiveColor=BABYLON.Color3.FromHexString(emissive);return m};
  function box(name,w,h,d,x,y,z,material){const m=BABYLON.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.position.set(x,y,z);m.material=material;return m}
  function sphere(name,diam,x,y,z,material){const m=BABYLON.MeshBuilder.CreateSphere(name,{diameter:diam,segments:12},scene);m.position.set(x,y,z);m.material=material;return m}
  function makeScene(){
    scene=new BABYLON.Scene(engine);scene.clearColor=new BABYLON.Color4(.55,.81,.91,1);scene.collisionsEnabled=true;
    if(!window.CANNON) throw new Error("Cannon.js failed to load. Check the physics CDN connection.");
    scene.enablePhysics(new BABYLON.Vector3(0,-9.81,0),new BABYLON.CannonJSPlugin(true,10,CANNON));
    const hemi=new BABYLON.HemisphericLight("skyLight",new BABYLON.Vector3(0,1,0),scene);hemi.intensity=.9;
    const sun=new BABYLON.DirectionalLight("sun",new BABYLON.Vector3(-.4,-1,.3),scene);sun.position.set(-25,45,-20);sun.intensity=1.05;
    camera=new BABYLON.FollowCamera("follow",new BABYLON.Vector3(0,6,12),scene);camera.radius=12;camera.heightOffset=5;camera.rotationOffset=180;camera.cameraAcceleration=.06;camera.maxCameraSpeed=10;camera.lowerRadiusLimit=9;camera.upperRadiusLimit=15;
    const grass=mat("grass","#79c77b"), road=mat("road","#4c5965"), line=mat("line","#f6e6a5"), curb=mat("curb","#e8e4d5"), blue=mat("blue","#55b9df"), red=mat("red","#f17b58"), yellow=mat("yellow","#ffd447"), white=mat("white","#fff8e9"), dark=mat("dark","#26394c"), green=mat("green","#55b985"), glass=mat("glass","#9ce1ef"), parcelMat=mat("parcel","#e8a64d");
    box("ground",220,.2,330,0,-.18,-130,grass);
    const roadMesh=box("mainRoad",17,.16,310,0,-.04,-135,road);
    roadMesh.physicsImpostor=new BABYLON.PhysicsImpostor(roadMesh,BABYLON.PhysicsImpostor.BoxImpostor,{mass:0,friction:1.1,restitution:0},scene);
    box("leftWalk",2,.24,310,-9.5,.02,-135,curb);box("rightWalk",2,.24,310,9.5,.02,-135,curb);
    for(let z=12;z>-285;z-=12){box("laneDash",.18,.025,5,0,.06,z,line)}
    // Town blocks, trees and colorful storefronts.
    const buildingMats=["#f3b66b","#e77f68","#78b9cf","#d5c58b","#a4c78e"].map((c,i)=>mat("building"+i,c));
    const trunk=mat("trunk","#8a6042"), leaf=mat("leaf","#398b62");
    for(let z=5;z>-285;z-=22){for(const side of [-1,1]){
      const x=side*(15+Math.random()*4), h=7+Math.random()*9, w=5+Math.random()*4;
      const b=box("townhouse",w,h,10,x,h/2-0.1,z,buildingMats[Math.floor(Math.random()*buildingMats.length)]);
      box("shopAwning",w+.2,.55,2,x,h*.48,z+4.8,side===1?red:blue);
      for(let wx=-1;wx<=1;wx++){box("window",1.15,1.35,.12,x+wx*1.5,h*.45,z+5.08,glass)}
      box("door",1.2,2,.12,x,h*.18,z+5.1,dark);
      const tx=side*(11.5+Math.random()*1.5), tz=z-6;
      box("treeTrunk",.55,2,.55,tx,1,tz,trunk);sphere("treeTop",3.1,tx,3,tz,leaf);
    }}
    // Roadside lamps.
    const lampMat=mat("lamp","#fff2b3","#fff2b3");
    for(let z=4;z>-270;z-=26){for(const side of [-1,1]){box("lampPost",.16,4,.16,side*8.9,2,z,dark);box("lampArm",1.1,.14,.14,side*8.4,3.8,z,dark);sphere("lampGlow",.45,side*7.9,3.65,z,lampMat)}}
    // Scooter body points toward negative Z.
    bike=new BABYLON.TransformNode("scooter",scene);bike.position.set(0,0,0);camera.lockedTarget=bike;
    bikeBody=BABYLON.MeshBuilder.CreateBox("scooterPhysicsBody",{width:1.05,height:.75,depth:1.9},scene);bikeBody.position.set(0,.82,0);bikeBody.isVisible=false;bikeBody.isPickable=false;
    bikeBody.physicsImpostor=new BABYLON.PhysicsImpostor(bikeBody,BABYLON.PhysicsImpostor.BoxImpostor,{mass:68,friction:.8,restitution:.04},scene);bikeImpostor=bikeBody.physicsImpostor;
    bikeImpostor.physicsBody.linearDamping=.12;bikeImpostor.physicsBody.angularDamping=.82;
    const body=box("scooterBody",1.05,.48,1.8,0,.78,0,red);body.parent=bike;
    const foot=box("footboard",.8,.16,1.15,0,.52,.05,yellow);foot.parent=bike;
    const frontFork=box("frontFork",.12,.9,.14,0,.55,-.78,dark);frontFork.parent=bike;
    const seat=box("seat",.85,.2,.65,0,1.1,.48,dark);seat.parent=bike;
    const handle=box("handle",1.25,.12,.12,0,1.35,-.88,dark);handle.parent=bike;
    const wheelMat=mat("rubber","#202a35"), hub=mat("hub","#dce5e9");
    for(const z of [-.82,.82]){const wh=BABYLON.MeshBuilder.CreateCylinder("wheel",{diameter:.82,height:.24,tessellation:20},scene);wh.rotation.z=Math.PI/2;wh.position.set(0,.42,z);wh.material=wheelMat;wh.parent=bike;wheels.push(wh);const h=sphere("hub",.25,0,.42,z,hub);h.parent=bike}
    rider=new BABYLON.TransformNode("rider",scene);rider.parent=bike;
    const torso=box("riderJacket",.72,.95,.48,0,1.65,.35,blue);torso.parent=rider;
    const head=sphere("riderHead",.62,0,2.35,.12,mat("skin","#f2bd91"));head.parent=rider;
    const helmet=sphere("helmet",.72,0,2.57,.12,yellow);helmet.scaling.y=.65;helmet.parent=rider;
    const visor=box("visor",.5,.13,.08,0,2.4,-.16,dark);visor.parent=rider;
    const armL=box("armL",.2,.72,.2,-.48,1.75,-.25,blue);armL.rotation.z=-.35;armL.parent=rider;
    const armR=box("armR",.2,.72,.2,.48,1.75,-.25,blue);armR.rotation.z=.35;armR.parent=rider;
    parcelMesh=box("deliveryParcel",.85,.7,.75,0,1.5,.8,parcelMat);parcelMesh.parent=bike;parcelMesh.isVisible=false;
    // Collectibles, pickup and hazards along the route.
    pickup=sphere("parcelPickup",1.1,0,.9,-34,mat("pickup","#ffe16b","#ffb51b"));
    const ring=BABYLON.MeshBuilder.CreateTorus("pickupRing",{diameter:1.7,thickness:.12},scene);ring.position.set(0,.08,-34);ring.material=yellow;
    destination=box("destinationPad",5,.12,4,0,.05,-routeLength,green);
    const marker=sphere("destinationMarker",1.4,0,1.1,-routeLength,mat("marker","#8ce6c1","#36e3a0"));
    marker.scaling.y=1.8;
    for(let i=0;i<18;i++){
      const z=-15-i*7.2, x=(i%2?1:-1)*(2.4+(i%3)*1.3);
      const c=sphere("coin",.62,x,1.1,z,yellow);c.metadata={collected:false};coins.push(c);
    }
    for(let i=0;i<10;i++){
      const z=-22-i*13, x=(i%2?1:-1)*(4.3+(i%3)*.8);
      const car=box("trafficCar",2.15,1.25,3.3,x,.65,z,i%2?blue:red);car.metadata={hit:false};car.physicsImpostor=new BABYLON.PhysicsImpostor(car,BABYLON.PhysicsImpostor.BoxImpostor,{mass:0,friction:.9,restitution:.02},scene);
      box("carRoof",1.7,.55,1.55,x,1.48,z,glass);
      hazards.push(car);
    }
    // Decorative clouds.
    const cloudMat=mat("cloud","#ffffff");
    for(let i=0;i<12;i++){const x=(i%2?1:-1)*(18+Math.random()*20),z=-i*24;for(let j=0;j<3;j++){const cl=sphere("cloud",3+Math.random()*2,x+j*2.2,16+Math.random()*5,z,cloudMat);cl.scaling.y=.6}}
    return scene;
  }
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.classList.remove("show"),1500)}
  function fmt(t){const m=Math.floor(t/60).toString().padStart(2,"0"),s=Math.floor(t%60).toString().padStart(2,"0");return m+":"+s}
  function reset(){
    state.speed=0;state.x=0;state.z=0;state.coins=0;state.time=0;state.parcel=false;state.damage=0;state.boost=100;state.score=0;
    bikeBody.position.set(0,.82,0);bikeBody.rotationQuaternion=BABYLON.Quaternion.Identity();bikeBody.rotation.set(0,0,0);
    bikeImpostor.setLinearVelocity(BABYLON.Vector3.Zero());bikeImpostor.setAngularVelocity(BABYLON.Vector3.Zero());bikeImpostor.forceUpdate();
    bike.position.set(0,0,0);bike.rotationQuaternion=null;bike.rotation.set(0,0,0);parcelMesh.isVisible=false;pickup.setEnabled(true);
    coins.forEach(c=>{c.setEnabled(true);c.metadata.collected=false});
    hazards.forEach(h=>{h.metadata.hit=false;h.setEnabled(true)});
    $("coins").textContent="0";$("timer").textContent="00:00";$("parcel").textContent="PICK UP";$("missionText").textContent="PICK UP THE PARCEL";$("distance").textContent="● 34 m";
    $("bottomHint").textContent="HOLD ▲ TO RIDE • COLLECT THE GLOWING PARCEL";
    startTime=performance.now();state.mode="playing";$("startScreen").classList.add("hidden");$("pauseScreen").classList.add("hidden");$("resultScreen").classList.add("hidden");$("game-shell").classList.add("playing");
  }
  function finish(success){
    state.mode="result";state.speed=0;
    const stars=success?(state.damage<18&&state.time<65?3:state.damage<45?2:1):0;
    $("resultEyebrow").textContent=success?"DELIVERY COMPLETE":"DELIVERY FAILED";
    $("resultTitle").textContent=success?"NICE WORK!":"OOPS! TRY AGAIN";
    $("stars").textContent=success?"★".repeat(stars)+"☆".repeat(3-stars):"☆☆☆";
    $("resultTime").textContent=fmt(state.time);$("resultCoins").textContent=state.coins;$("resultDamage").textContent=Math.max(0,100-state.damage)+"%";
    $("resultScreen").classList.remove("hidden");
  }
  function pause(){if(state.mode!=="playing")return;state.mode="paused";$("pauseScreen").classList.remove("hidden")}
  function resume(){if(state.mode!=="paused")return;state.mode="playing";$("pauseScreen").classList.add("hidden");lastFrame=performance.now()}
  function input(name){return !!(state.keys[name]||state.touch[name])}
  function update(dt){
    if(state.mode!=="playing")return;
    state.time=(performance.now()-startTime)/1000;
    const forwardInput=input("accelerate")||input("up"), reverse=input("brake")||input("down"), left=input("left"), right=input("right"), boost=input("boost");
    const steer=(right?1:0)-(left?1:0), body=bikeImpostor.physicsBody;
    const velocity=body.velocity, orientation=bikeBody.rotationQuaternion||BABYLON.Quaternion.Identity();
    const forward=BABYLON.Vector3.TransformNormal(new BABYLON.Vector3(0,0,-1),BABYLON.Matrix.FromQuaternion(orientation)).normalize();
    const side=BABYLON.Vector3.TransformNormal(new BABYLON.Vector3(1,0,0),BABYLON.Matrix.FromQuaternion(orientation)).normalize();
    const speed=Math.hypot(velocity.x,velocity.z);
    if(forwardInput)bikeImpostor.applyForce(forward.scale(boost&&state.boost>0?1120:760),bikeBody.getAbsolutePosition());
    if(reverse)bikeImpostor.applyForce(forward.scale(-1050),bikeBody.getAbsolutePosition());
    if(!forwardInput&&!reverse){velocity.x*=Math.max(0,1-dt*.24);velocity.z*=Math.max(0,1-dt*.24)}
    const lateralSpeed=velocity.x*side.x+velocity.z*side.z;
    bikeImpostor.applyImpulse(side.scale(-lateralSpeed*68*Math.min(1,dt*5)),bikeBody.getAbsolutePosition());
    body.angularVelocity.y=-steer*Math.min(1.45,.22+speed*.075);
    body.torque.x+=-body.quaternion.x*260-body.angularVelocity.x*38;
    body.torque.z+=-body.quaternion.z*260-body.angularVelocity.z*38;
    if(boost&&state.boost>0&&forwardInput)state.boost=Math.max(0,state.boost-dt*34);else state.boost=Math.min(100,state.boost+dt*12);
    const maxSpeed=boost&&state.boost>0?19:14.5;
    if(speed>maxSpeed){const scale=maxSpeed/speed;velocity.x*=scale;velocity.z*=scale}
    state.speed=Math.hypot(velocity.x,velocity.z);state.x=bikeBody.position.x;state.z=bikeBody.position.z;
    bike.position.set(bikeBody.position.x,bikeBody.position.y-.82,bikeBody.position.z);
    bike.rotationQuaternion=orientation.clone();
    rider.rotation.z=clamp(-steer*.16,-.2,.2);
    wheels.forEach(w=>{w.rotation.x+=state.speed*dt*2.4});
    bike.position.y+=Math.abs(Math.sin(performance.now()*.012))*Math.min(.045,state.speed*.002);
    coins.forEach(c=>{if(c.isEnabled()&&BABYLON.Vector3.Distance(bikeBody.position,c.position)<1.55){c.setEnabled(false);state.coins++;$("coins").textContent=state.coins;toast("+1 COIN!") }});
    if(pickup.isEnabled()&&BABYLON.Vector3.Distance(bikeBody.position,pickup.position)<2.2){pickup.setEnabled(false);state.parcel=true;parcelMesh.isVisible=true;$("parcel").textContent="ON BOARD";$("missionText").textContent="DELIVER THE PARCEL";$("bottomHint").textContent="KEEP THE PARCEL SAFE • REACH THE GREEN DROP ZONE";toast("PARCEL COLLECTED!")}
    hazards.forEach(h=>{if(h.isEnabled()&&!h.metadata.hit&&Math.abs(bikeBody.position.z-h.position.z)<2.25&&Math.abs(bikeBody.position.x-h.position.x)<1.55){h.metadata.hit=true;state.damage=clamp(state.damage+22,0,100);velocity.x*=.48;velocity.z*=.48;toast("CRASH! PARCEL DAMAGE "+state.damage+"%");if(state.damage>=100)finish(false)}});
    const distance=Math.max(0,Math.round(Math.abs(state.z+(state.parcel?routeLength:34))));$("distance").textContent="● "+distance+" m";
    $("timer").textContent=fmt(state.time);
    if(state.parcel&&state.z<=-routeLength+2){finish(true)}
    if(!state.parcel&&state.z<-42){toast("YOU MISSED THE PARCEL!");finish(false)}
    if(state.z<-routeLength-15&&!state.parcel)finish(false);
    camera.radius=12+Math.max(0,state.speed-12)*.12;camera.heightOffset=5+Math.max(0,state.speed-12)*.06;
  }
  function bindControls(){
    const map={ArrowUp:"accelerate",KeyW:"accelerate",ArrowDown:"brake",KeyS:"brake",ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",Space:"boost"};
    window.addEventListener("keydown",e=>{if(map[e.code]){e.preventDefault();state.keys[map[e.code]]=true}if(e.code==="Escape")pause()});
    window.addEventListener("keyup",e=>{if(map[e.code])state.keys[map[e.code]]=false});
    document.querySelectorAll("[data-control]").forEach(btn=>{
      const key=btn.dataset.control;
      const down=e=>{e.preventDefault();state.touch[key]=true;btn.classList.add("pressed")};
      const up=e=>{e.preventDefault();state.touch[key]=false;btn.classList.remove("pressed")};
      btn.addEventListener("pointerdown",down);btn.addEventListener("pointerup",up);btn.addEventListener("pointercancel",up);btn.addEventListener("pointerleave",up);
    });
    $("startBtn").onclick=reset;$("resumeBtn").onclick=resume;$("restartBtn").onclick=reset;$("nextBtn").onclick=reset;$("pauseBtn").onclick=pause;
    window.addEventListener("blur",()=>{if(state.mode==="playing")pause()});
  }
  makeScene();bindControls();
  engine.runRenderLoop(()=>{const now=performance.now(),dt=Math.min(.04,(now-lastFrame)/1000||0);lastFrame=now;update(dt);scene.render()});
  window.addEventListener("resize",()=>{engine.resize();if(camera){const portrait=window.innerHeight>window.innerWidth&&window.innerWidth<=700;camera.radius=portrait?15:12;camera.heightOffset=portrait?6.5:5;}});
  if(camera&&window.innerHeight>window.innerWidth&&window.innerWidth<=700){camera.radius=15;camera.heightOffset=6.5;}
  // Keep the render surface crisp and the game in landscape on phones.
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&state.mode==="playing")pause()});
})();