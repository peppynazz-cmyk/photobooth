// Efek 3D hero (mengikuti mouse)
(function(){
  var st=document.getElementById('stage');
  if(st){
    st.style.transition='transform .2s';
    st.addEventListener('mousemove',function(e){
      var r=st.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
      st.style.transform='rotateY('+(x*14)+'deg) rotateX('+(-y*10)+'deg)';
    });
    st.addEventListener('mouseleave',function(){st.style.transform='';});
  }
  // Filter kategori galeri
  var chips=document.getElementById('chips');
  if(chips){
    chips.addEventListener('click',function(e){
      var c=e.target.getAttribute('data-c'); if(c===null) return;
      chips.querySelectorAll('.chip').forEach(function(b){b.classList.toggle('on',b===e.target);});
      document.querySelectorAll('#grid .tpl').forEach(function(card){
        card.style.display=(c===''||card.getAttribute('data-cat')===c)?'':'none';
      });
    });
  }
})();
