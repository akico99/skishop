// 실시간 예약 창: 메인 페이지 안에서 예약을 받아 reserve.html과 같은 예약 서버(Supabase create_reservation)에 저장한다.
(function () {
	var SUPABASE_URL = 'https://ffreclgubmxdznubedam.supabase.co';
	var SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcmVjbGd1Ym14ZHpudWJlZGFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg3NDI2OTIsImV4cCI6MjA5NDMxODY5Mn0.PLb2oy5u5qd7lqFOlbr4UJDIk2okxy3OJZkE1sW6FLY';
	var SUPABASE_SCRIPT = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
	// 예약이 저장되면 reserve.html처럼 구글시트에도 한 줄 남긴다
	var SHEET_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbwZGS561JzcV84T7eiHqCdtogZhB3Y2fb4JSgzRMpmJgjG_cuNrlUY4q0g6-5XxtArIvQ/exec';
	var RENTAL_PRICE = { equip: 20000, wear: 20000 };
	// 리프트권 [대인, 소인] 정상가와 렌탈 고객 할인가 (nol.js 견적 영수증과 같은 표)
	var LIFT_REGULAR = {
		weekday: { 3: [63000, 50000], 4: [73000, 58000], 6: [83000, 66000] },
		weekend: { 3: [77000, 61000], 4: [87000, 69000], 6: [97000, 77000] }
	};
	var LIFT_DISCOUNTED = {
		weekday: { 3: [46000, 37000], 4: [53000, 42000], 6: [61000, 48000] },
		weekend: { 3: [56000, 45000], 4: [64000, 50000], 6: [71000, 56000] }
	};
	var LIFT_HOURS = ['3', '4', '6'];
	var MAX_COUNT = 20;

	var dialog = document.getElementById('book');
	var form = document.getElementById('book_form');
	var doneBox = document.getElementById('book_done');
	var failBox = document.getElementById('book_fail');
	var errorText = document.getElementById('book_error');
	var submitButton = document.getElementById('book_submit');
	var fields = form.elements;
	var counts = { equip: 0, wear: 0, liftAdult: 0, liftChild: 0 };
	var holidayNames = holidayMap(window.NOLLEOWA_DEFAULT_HOLIDAYS);
	var clientPromise = null;

	function won(value) { return value.toLocaleString('ko-KR'); }

	function holidayMap(list) {
		var map = {};
		(Array.isArray(list) ? list : []).forEach(function (holiday) {
			if (holiday && /^\d{4}-\d{2}-\d{2}$/.test(holiday.date)) map[holiday.date] = holiday.name || '공휴일';
		});
		return map;
	}

	// 예약 서버 라이브러리는 예약 창을 처음 열 때 받는다
	function getClient() {
		if (!clientPromise) {
			clientPromise = new Promise(function (resolve, reject) {
				var script = document.createElement('script');
				script.src = SUPABASE_SCRIPT;
				script.onload = function () { resolve(window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)); };
				script.onerror = function () {
					clientPromise = null;
					reject(new Error('예약 서버 라이브러리를 불러오지 못했습니다.'));
				};
				document.head.appendChild(script);
			});
			clientPromise.then(loadSavedHolidays).catch(function () {});
		}
		return clientPromise;
	}

	// 관리자 페이지에서 저장한 공휴일 목록이 있으면 기본 목록 대신 쓴다
	function loadSavedHolidays(client) {
		client.from('site_content').select('value').eq('key', 'holidays').maybeSingle().then(function (result) {
			if (!result.data) return;
			try {
				var list = JSON.parse(result.data.value);
				if (Array.isArray(list)) holidayNames = holidayMap(list);
			} catch (error) {
				console.error('[놀러와] 공휴일 목록을 읽지 못해 기본 목록을 씁니다.', error);
			}
			render();
		});
	}

	function todayString() {
		var now = new Date();
		now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
		return now.toISOString().slice(0, 10);
	}

	// 토·일요일과 공휴일은 리프트권 주말 요금
	function dayType(dateString) {
		if (!dateString) return 'weekday';
		if (holidayNames[dateString]) return 'weekend';
		var day = new Date(dateString + 'T00:00:00').getDay();
		return day === 0 || day === 6 ? 'weekend' : 'weekday';
	}

	function quote() {
		var hours = fields.liftHours.value;
		var day = dayType(fields.visitDate.value);
		var lines = [];
		var saving = 0;
		if (counts.equip) lines.push({ label: '장비(스키 or 보드)', count: counts.equip, amount: counts.equip * RENTAL_PRICE.equip });
		if (counts.wear) lines.push({ label: '의류(상하의 세트)', count: counts.wear, amount: counts.wear * RENTAL_PRICE.wear });
		if (hours) {
			var discounted = LIFT_DISCOUNTED[day][hours];
			var regular = LIFT_REGULAR[day][hours];
			if (counts.liftAdult) lines.push({ label: '리프트권 ' + hours + '시간 대인', count: counts.liftAdult, amount: counts.liftAdult * discounted[0] });
			if (counts.liftChild) lines.push({ label: '리프트권 ' + hours + '시간 소인', count: counts.liftChild, amount: counts.liftChild * discounted[1] });
			saving = (regular[0] - discounted[0]) * counts.liftAdult + (regular[1] - discounted[1]) * counts.liftChild;
		}
		var total = lines.reduce(function (sum, line) { return sum + line.amount; }, 0);
		return { lines: lines, total: total, saving: saving, liftCount: hours ? counts.liftAdult + counts.liftChild : 0 };
	}

	function renderDayText() {
		var dateString = fields.visitDate.value;
		var dayText = document.getElementById('book_day');
		var weekend = dayType(dateString) === 'weekend';
		dayText.classList.toggle('is-weekend', Boolean(dateString) && weekend);
		if (!dateString) dayText.textContent = '날짜를 고르면 주중·주말 요금으로 계산해 드려요';
		else if (holidayNames[dateString]) dayText.textContent = holidayNames[dateString] + ' · 리프트권 주말 요금이에요';
		else dayText.textContent = weekend ? '주말 · 리프트권 주말 요금이에요' : '주중 · 리프트권 주중 요금이에요';
	}

	function render() {
		form.querySelectorAll('[data-book-qty]').forEach(function (stepper) {
			var name = stepper.getAttribute('data-book-qty');
			stepper.querySelector('output').textContent = counts[name];
			stepper.querySelector('[data-step="-1"]').disabled = counts[name] === 0;
			stepper.querySelector('[data-step="1"]').disabled = counts[name] === MAX_COUNT;
		});
		document.getElementById('book_lift').hidden = !fields.liftHours.value;
		renderDayText();
		var result = quote();
		var saveText = document.getElementById('book_save');
		document.getElementById('book_total').textContent = won(result.total);
		saveText.hidden = result.saving === 0;
		saveText.querySelector('span').textContent = won(result.saving);
	}

	function showView(view) {
		form.hidden = view !== form;
		doneBox.hidden = view !== doneBox;
		failBox.hidden = view !== failBox;
	}

	function calcCount(name) {
		return Number(document.querySelector('#calc_form [data-qty="' + name + '"] output').textContent) || 0;
	}

	// 누른 버튼에 맞춰 인원과 품목을 미리 채운다
	function prefill(source) {
		if (source === 'party') {
			var party = Number(document.getElementById('party_count').textContent) || 1;
			counts.equip = party;
			counts.wear = party;
		} else if (source === 'calc') {
			var calcForm = document.getElementById('calc_form');
			counts.equip = calcCount('equip');
			counts.wear = calcCount('wear');
			counts.liftAdult = calcCount('liftAdult');
			counts.liftChild = calcCount('liftChild');
			fields.liftHours.value = calcForm.elements.liftHours.value;
		} else if (source === 'set' || counts.equip + counts.wear + counts.liftAdult + counts.liftChild === 0) {
			counts.equip = Math.max(counts.equip, 1);
			counts.wear = Math.max(counts.wear, 1);
		}
	}

	function openBook(source) {
		prefill(source);
		fields.visitDate.min = todayString();
		errorText.textContent = '';
		showView(form);
		render();
		dialog.showModal();
		form.querySelector('.book_body').scrollTop = 0;
		document.documentElement.classList.add('book_open');
		getClient().catch(function () {});
	}

	function fail(field, message) {
		errorText.textContent = message;
		if (field) field.focus();
		return false;
	}

	function isValidName(value) { return value.length >= 2 && /[가-힣a-zA-Z]/.test(value); }
	function isValidPhone(value) { return /^(010\d{8}|01[16789]\d{7,8})$/.test(value.replace(/\D/g, '')); }

	function formatPhone(value) {
		var digits = value.replace(/\D/g, '').slice(0, 11);
		if (digits.length < 4) return digits;
		if (digits.length < 8) return digits.slice(0, 3) + '-' + digits.slice(3);
		var middleEnd = digits.length === 10 ? 6 : 7;
		return digits.slice(0, 3) + '-' + digits.slice(3, middleEnd) + '-' + digits.slice(middleEnd);
	}

	function checkForm(result) {
		if (!fields.visitDate.value) return fail(fields.visitDate, '방문 날짜를 골라 주세요.');
		if (fields.visitDate.value < todayString()) return fail(fields.visitDate, '지난 날짜는 예약할 수 없어요.');
		if (!counts.equip && !counts.wear && !result.liftCount) return fail(null, '렌탈이나 리프트권을 1개 이상 골라 주세요.');
		if (!isValidName(fields.guestName.value.trim())) return fail(fields.guestName, '이름은 2자 이상, 한글 또는 영문으로 입력해 주세요.');
		if (!isValidPhone(fields.guestPhone.value)) return fail(fields.guestPhone, '010으로 시작하는 휴대폰 번호를 정확히 입력해 주세요.');
		if (!fields.agree.checked) return fail(fields.agree, '이용약관 및 개인정보 수집·이용에 동의해 주세요.');
		errorText.textContent = '';
		return true;
	}

	function buildPayload() {
		var hours = fields.liftHours.value;
		var payload = {
			name: fields.guestName.value.trim(),
			phone: formatPhone(fields.guestPhone.value),
			visit_date: fields.visitDate.value,
			visit_time: fields.visitTime.value,
			equip_normal: counts.equip, equip_premium: 0,
			cloth_normal: counts.wear, cloth_premium: 0,
			helmet_count: 0, goggle_count: 0, visor_count: 0,
			helmet_own: false,
			memo: fields.memo.value.trim() || null
		};
		LIFT_HOURS.forEach(function (liftHours) {
			payload['lift_' + liftHours + 'h_adult'] = hours === liftHours ? counts.liftAdult : 0;
			payload['lift_' + liftHours + 'h_child'] = hours === liftHours ? counts.liftChild : 0;
		});
		return payload;
	}

	function syncToSheet(reservation) {
		fetch(SHEET_WEBHOOK_URL, {
			method: 'POST',
			mode: 'no-cors',
			headers: { 'Content-Type': 'text/plain;charset=utf-8' },
			body: JSON.stringify(reservation)
		}).catch(function () {});
	}

	function showDone(reservation, result) {
		var list = document.getElementById('done_lines');
		list.textContent = '';
		result.lines.forEach(function (line) {
			var item = document.createElement('li');
			var label = document.createElement('span');
			var amount = document.createElement('b');
			label.textContent = line.label + ' × ' + line.count;
			amount.textContent = won(line.amount) + '원';
			item.appendChild(label);
			item.appendChild(amount);
			list.appendChild(item);
		});
		document.getElementById('done_no').textContent = '#' + String(reservation.reservation_no).padStart(4, '0');
		document.getElementById('done_name').textContent = reservation.name;
		document.getElementById('done_date').textContent = reservation.visit_date + ' ' + reservation.visit_time;
		document.getElementById('done_total').textContent = won(result.total);
		showView(doneBox);
	}

	function resetForm() {
		form.reset();
		Object.keys(counts).forEach(function (name) { counts[name] = 0; });
		render();
	}

	form.addEventListener('submit', function (event) {
		event.preventDefault();
		var result = quote();
		if (!checkForm(result)) return;
		var payload = buildPayload();
		submitButton.disabled = true;
		submitButton.textContent = '예약 접수 중...';
		getClient()
			.then(function (client) { return client.rpc('create_reservation', { p: payload }); })
			.then(function (response) {
				if (response.error) throw response.error;
				if (!response.data) throw new Error('예약 저장 결과를 받지 못했습니다.');
				showDone(response.data, result);
				// 스마트로그 주문 전환: 금액만 보내고 이름·연락처는 보내지 않는다
				try { if (window.nolSmlogTrace) window.nolSmlogTrace('order', result.total); } catch (error) {}
				syncToSheet(response.data);
				resetForm();
			})
			.catch(function (error) {
				console.error('[놀러와] 예약 오류:', error);
				showView(failBox);
			})
			.finally(function () {
				submitButton.disabled = false;
				submitButton.textContent = '예약 신청하기';
			});
	});

	form.addEventListener('click', function (event) {
		var button = event.target.closest('[data-book-qty] [data-step]');
		if (!button) return;
		var name = button.parentElement.getAttribute('data-book-qty');
		counts[name] = Math.min(MAX_COUNT, Math.max(0, counts[name] + Number(button.getAttribute('data-step'))));
		render();
	});
	form.addEventListener('change', render);
	fields.guestPhone.addEventListener('input', function () { fields.guestPhone.value = formatPhone(fields.guestPhone.value); });

	document.addEventListener('click', function (event) {
		var trigger = event.target.closest('[data-book]');
		if (!trigger) return;
		event.preventDefault();
		openBook(trigger.getAttribute('data-book'));
	});
	dialog.addEventListener('click', function (event) {
		if (event.target === dialog || event.target.closest('[data-book-close]')) dialog.close();
		if (event.target.closest('[data-book-retry]')) showView(form);
	});
	dialog.addEventListener('close', function () { document.documentElement.classList.remove('book_open'); });
	// 블로그의 예약 버튼(/#book)으로 들어오면 바로 예약 창을 연다
	if (location.hash === '#book') openBook('');
})();
