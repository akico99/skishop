// 놀러와스키샵 테스트 페이지(/new/) 동작
(function () {
	var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var hero = document.getElementById('hero');
	var header = document.getElementById('hd');

	// 머리글: 첫 화면(남색)을 지나면 흰 바탕으로 바꾼다
	function updateHeader() {
		header.classList.toggle('is-solid', window.scrollY > hero.offsetHeight - 120);
	}
	window.addEventListener('scroll', updateHeader, { passive: true });
	updateHeader();

	// 휴대폰 메뉴 열고 닫기
	var menuButton = document.querySelector('.hd_menu');
	var menu = document.getElementById('gnb');
	menuButton.addEventListener('click', function () {
		var open = menu.classList.toggle('is-open');
		menuButton.setAttribute('aria-expanded', String(open));
	});
	menu.addEventListener('click', function (event) {
		if (event.target.closest('a')) {
			menu.classList.remove('is-open');
			menuButton.setAttribute('aria-expanded', 'false');
		}
	});

	// 첫 화면 가격: 자리마다 숫자 띠를 만들어 두 바퀴 굴린 뒤 목표 숫자에 멈춘다
	var odometer = document.querySelector('.odo');
	var digitStrips = [];
	odometer.textContent = '';
	odometer.getAttribute('data-value').split('').forEach(function (character) {
		if (!/[0-9]/.test(character)) {
			var separator = document.createElement('span');
			separator.className = 'odo_c';
			separator.textContent = character;
			odometer.appendChild(separator);
			return;
		}
		var box = document.createElement('span');
		box.className = 'odo_d';
		var strip = document.createElement('span');
		strip.className = 'odo_strip';
		for (var i = 0; i < 30; i++) {
			var number = document.createElement('span');
			number.textContent = i % 10;
			strip.appendChild(number);
		}
		box.setAttribute('aria-hidden', 'true');
		box.appendChild(strip);
		odometer.appendChild(box);
		digitStrips.push({ strip: strip, target: 20 + Number(character) });
	});
	function rollOdometer() {
		digitStrips.forEach(function (item, index) {
			item.strip.style.transitionDelay = reduceMotion ? '0s' : (0.15 * index) + 's';
			item.strip.style.transform = 'translateY(' + (-item.target) + 'em)';
		});
	}

	// 제목을 한 줄씩 올리고 가격을 굴린다
	window.requestAnimationFrame(function () {
		hero.classList.add('is-ready');
		window.setTimeout(rollOdometer, reduceMotion ? 0 : 500);
	});

	// 첫 화면에 내리는 눈. 화면에 첫 화면이 보일 때만 그린다
	var canvas = document.getElementById('snow');
	if (!reduceMotion && canvas.getContext) {
		var context = canvas.getContext('2d');
		var flakes = [];
		var running = false;
		function resizeCanvas() {
			var ratio = window.devicePixelRatio || 1;
			canvas.width = hero.offsetWidth * ratio;
			canvas.height = hero.offsetHeight * ratio;
			context.setTransform(ratio, 0, 0, ratio, 0, 0);
			var count = Math.round(hero.offsetWidth / 14);
			flakes = [];
			for (var i = 0; i < count; i++) {
				flakes.push({
					x: Math.random() * hero.offsetWidth,
					y: Math.random() * hero.offsetHeight,
					radius: 0.8 + Math.random() * 2.4,
					speed: 0.3 + Math.random() * 0.9,
					drift: Math.random() * Math.PI * 2,
					alpha: 0.35 + Math.random() * 0.5
				});
			}
		}
		function drawSnow() {
			if (!running) return;
			var width = hero.offsetWidth;
			var height = hero.offsetHeight;
			context.clearRect(0, 0, width, height);
			flakes.forEach(function (flake) {
				flake.y += flake.speed;
				flake.drift += 0.01;
				flake.x += Math.sin(flake.drift) * 0.4;
				if (flake.y > height + 4) {
					flake.y = -4;
					flake.x = Math.random() * width;
				}
				context.beginPath();
				context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
				context.fillStyle = 'rgba(255,255,255,' + flake.alpha + ')';
				context.fill();
			});
			window.requestAnimationFrame(drawSnow);
		}
		resizeCanvas();
		window.addEventListener('resize', resizeCanvas);
		new IntersectionObserver(function (entries) {
			var visible = entries[0].isIntersecting;
			if (visible && !running) {
				running = true;
				drawSnow();
			}
			running = visible;
		}).observe(hero);
	}

	// 장비·바이저헬멧·강습 사진은 화면 가까이 왔을 때 받는다
	function loadPhotos(box) {
		box.querySelectorAll('img[data-src]').forEach(function (img) {
			img.src = img.getAttribute('data-src');
			img.removeAttribute('data-src');
		});
	}
	var photoBoxes = document.querySelectorAll('.prod-swiper');
	var photoObserver = new IntersectionObserver(function (entries) {
		entries.forEach(function (entry) {
			if (!entry.isIntersecting) return;
			loadPhotos(entry.target);
			photoObserver.unobserve(entry.target);
		});
	}, { rootMargin: '600px 0px' });
	photoBoxes.forEach(function (box) { photoObserver.observe(box); });

	// 처음 보일 때 아래에서 올라오는 효과(빠르게 지나친 블록도 보이게 한다)
	var hiddenItems = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
	var revealQueued = false;
	function revealPassedItems() {
		revealQueued = false;
		var limit = window.innerHeight * 0.92;
		hiddenItems = hiddenItems.filter(function (item) {
			if (reduceMotion || item.getBoundingClientRect().top < limit) {
				item.classList.add('is-in');
				return false;
			}
			return true;
		});
		if (!hiddenItems.length) window.removeEventListener('scroll', queueReveal);
	}
	function queueReveal() {
		if (revealQueued) return;
		revealQueued = true;
		window.setTimeout(revealPassedItems, 60);
	}
	window.addEventListener('scroll', queueReveal, { passive: true });
	window.addEventListener('resize', queueReveal);
	revealPassedItems();

	// 사진 넘기기
	if (window.Swiper) {
		new Swiper('.hero-swiper', {
			loop: true,
			effect: 'fade',
			fadeEffect: { crossFade: true },
			speed: reduceMotion ? 0 : 1000,
			autoplay: reduceMotion ? false : { delay: 4000, disableOnInteraction: false },
			pagination: { el: '.hero_dots', clickable: true }
		});
		photoBoxes.forEach(function (box) {
			new Swiper(box, {
				loop: true,
				speed: reduceMotion ? 0 : 600,
				autoplay: reduceMotion ? false : { delay: 3500, disableOnInteraction: false },
				navigation: { prevEl: box.querySelector('.prod_prev'), nextEl: box.querySelector('.prod_next') }
			});
		});
	}

	// 몇 명이서 놀러와요? 인원 × 장비+의류 세트 요금
	var FULLSET_PRICE = 40000;
	var PARTY_MIN = 1;
	var PARTY_MAX = 20;
	var partyCount = 2;
	var partyOutput = document.getElementById('party_count');
	var partyTotal = document.getElementById('party_total');
	var partyButtons = document.querySelectorAll('[data-party]');
	function renderParty() {
		partyOutput.textContent = partyCount;
		partyTotal.textContent = (partyCount * FULLSET_PRICE).toLocaleString('ko-KR');
		partyButtons.forEach(function (button) {
			var step = Number(button.getAttribute('data-party'));
			button.disabled = step < 0 ? partyCount <= PARTY_MIN : partyCount >= PARTY_MAX;
		});
	}
	partyButtons.forEach(function (button) {
		button.addEventListener('click', function () {
			partyCount = Math.min(PARTY_MAX, Math.max(PARTY_MIN, partyCount + Number(button.getAttribute('data-party'))));
			renderParty();
		});
	});
	renderParty();

	// 옷 사진을 누르면 큰 모델컷을 바꾼다
	var lookImage = document.getElementById('look_img');
	var lookName = document.getElementById('look_name');
	var lookButtons = document.querySelectorAll('.look_swatches button');
	lookImage.addEventListener('load', function () { lookImage.classList.remove('is-changing'); });
	lookButtons.forEach(function (button) {
		button.addEventListener('click', function () {
			lookButtons.forEach(function (other) { other.setAttribute('aria-checked', String(other === button)); });
			var order = Array.prototype.indexOf.call(lookButtons, button) + 1;
			lookImage.classList.add('is-changing');
			window.setTimeout(function () {
				lookImage.src = button.getAttribute('data-img');
				lookName.textContent = order + ' / ' + lookButtons.length;
			}, reduceMotion ? 0 : 200);
		});
		new Image().src = button.getAttribute('data-img');
	});

	// 리프트권 주중·주말 전환
	var passList = document.getElementById('pass_list');
	var dayButtons = document.querySelectorAll('.day_toggle button');
	dayButtons.forEach(function (button) {
		button.addEventListener('click', function () {
			dayButtons.forEach(function (other) { other.setAttribute('aria-checked', String(other === button)); });
			passList.setAttribute('data-day', button.getAttribute('data-day'));
		});
	});

	// 이용 방법 탭
	var tabs = document.querySelectorAll('#c_guide [role="tab"]');
	function selectTab(selectedTab) {
		tabs.forEach(function (tab) {
			var selected = tab === selectedTab;
			tab.setAttribute('aria-selected', String(selected));
			tab.tabIndex = selected ? 0 : -1;
			document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
		});
	}
	tabs.forEach(function (tab, index) {
		tab.addEventListener('click', function () { selectTab(tab); });
		tab.addEventListener('keydown', function (event) {
			if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
			var nextTab = tabs[(index + 1) % tabs.length];
			selectTab(nextTab);
			nextTab.focus();
		});
	});

	// 견적 영수증: 리프트권 [대인, 소인] 정상가와 렌탈 고객 할인가(정상가에서 27% 할인), 렌탈 요금
	var LIFT_REGULAR = {
		weekday: { 3: [63000, 50000], 4: [73000, 58000], 6: [83000, 66000] },
		weekend: { 3: [77000, 61000], 4: [87000, 69000], 6: [97000, 77000] }
	};
	var LIFT_DISCOUNTED = {
		weekday: { 3: [46000, 37000], 4: [53000, 42000], 6: [61000, 48000] },
		weekend: { 3: [56000, 45000], 4: [64000, 50000], 6: [71000, 56000] }
	};
	var ITEMS = [
		{ name: 'equip', label: '장비', price: 20000 },
		{ name: 'wear', label: '의류', price: 20000 }
	];
	var DAY_LABELS = { weekday: '주중 (월~금)', weekend: '주말 (토·일)' };
	var MAX_COUNT = 20;
	var counts = { liftAdult: 0, liftChild: 0, equip: 0, wear: 0 };
	var form = document.getElementById('calc_form');
	var receiptLines = document.getElementById('receipt_lines');
	var receiptSave = document.getElementById('receipt_save');
	function won(value) { return value.toLocaleString('ko-KR'); }
	function addLine(label, count, unitPrice) {
		var line = document.createElement('li');
		var name = document.createElement('span');
		name.textContent = label + ' × ' + count;
		var amount = document.createElement('b');
		amount.textContent = won(count * unitPrice) + '원';
		line.appendChild(name);
		line.appendChild(amount);
		receiptLines.appendChild(line);
		return count * unitPrice;
	}
	function updateReceipt() {
		var day = form.elements.day.value;
		var hours = form.elements.liftHours.value;
		var total = 0;
		var saving = 0;
		receiptLines.textContent = '';
		ITEMS.forEach(function (item) {
			if (counts[item.name]) total += addLine(item.label, counts[item.name], item.price);
		});
		if (hours) {
			var discounted = LIFT_DISCOUNTED[day][hours];
			var regular = LIFT_REGULAR[day][hours];
			if (counts.liftAdult) total += addLine('리프트권 ' + hours + '시간 대인', counts.liftAdult, discounted[0]);
			if (counts.liftChild) total += addLine('리프트권 ' + hours + '시간 소인', counts.liftChild, discounted[1]);
			saving = (regular[0] - discounted[0]) * counts.liftAdult + (regular[1] - discounted[1]) * counts.liftChild;
		}
		if (!receiptLines.children.length) {
			var empty = document.createElement('li');
			empty.className = 'receipt_empty';
			empty.textContent = '품목과 인원을 골라 주세요';
			receiptLines.appendChild(empty);
		}
		document.getElementById('receipt_day').textContent = DAY_LABELS[day];
		document.getElementById('receipt_total').textContent = won(total);
		receiptSave.hidden = saving === 0;
		receiptSave.querySelector('span').textContent = won(saving);
	}
	form.querySelectorAll('[data-qty]').forEach(function (stepper) {
		var name = stepper.getAttribute('data-qty');
		var output = stepper.querySelector('output');
		var minusButton = stepper.querySelector('[data-step="-1"]');
		var plusButton = stepper.querySelector('[data-step="1"]');
		function render() {
			output.textContent = counts[name];
			minusButton.disabled = counts[name] === 0;
			plusButton.disabled = counts[name] === MAX_COUNT;
		}
		stepper.addEventListener('click', function (event) {
			var button = event.target.closest('[data-step]');
			if (!button) return;
			counts[name] = Math.min(MAX_COUNT, Math.max(0, counts[name] + Number(button.getAttribute('data-step'))));
			render();
			updateReceipt();
		});
		render();
	});
	form.addEventListener('change', updateReceipt);
	updateReceipt();
})();





