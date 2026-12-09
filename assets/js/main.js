(function () {
  var body = document.body;
  var header = document.getElementById('header');
  var footer = document.getElementById('footer');
  var main = document.getElementById('main');

  // Play initial animations on page load.
  window.addEventListener('load', function () {
    window.setTimeout(function () {
      body.classList.remove('is-preload');
    }, 100);
  });

  // Touch screens (no hover): turn on touch mode.
  if (window.matchMedia('(hover: none)').matches) {
    body.classList.add('is-touch');
  }

  // Footer: in the side panel on wide screens, below the page on narrow ones.
  if (header && footer && main) {
    var narrow = window.matchMedia('(max-width: 980px)');
    var placeFooter = function () {
      if (narrow.matches) main.after(footer);
      else header.appendChild(footer);
    };
    placeFooter();
    narrow.addEventListener('change', placeFooter);
  }

  // Phones: once the header (with its Order button) has scrolled away, show a
  // small Order button at the bottom of the screen, until the order form is in view.
  var sticky = document.querySelector('.order-sticky');
  if (sticky && header && window.IntersectionObserver) {
    var phone = window.matchMedia('(max-width: 980px)');
    var headerInView = true;
    var orderInView = false;
    var showSticky = function () {
      sticky.hidden = !phone.matches || headerInView || orderInView;
    };
    new IntersectionObserver(function (entries) {
      headerInView = entries[0].isIntersecting;
      showSticky();
    }).observe(header);
    var orderSection = document.getElementById('order');
    if (orderSection) {
      // The order section counts as in view once it reaches the middle of the screen.
      new IntersectionObserver(
        function (entries) {
          orderInView = entries[0].isIntersecting;
          showSticky();
        },
        { rootMargin: '0px 0px -50% 0px' }
      ).observe(orderSection);
    }
    phone.addEventListener('change', showSticky);
  }

  // Christmas order-by dates: hide each line after its date, and the box when all are gone.
  var christmas = document.querySelector('.order-christmas');
  if (christmas) {
    var today = new Date();
    var lines = Array.prototype.slice.call(christmas.querySelectorAll('[data-until]'));
    lines.forEach(function (line) {
      // A date is shown until the end of that day.
      line.hidden = today > new Date(line.dataset.until + 'T23:59:59');
    });
    christmas.hidden = lines.every(function (line) {
      return line.hidden;
    });
  }

  // Gallery: open photos in a viewer over the page. Without this script the
  // links still open the full-size photos on their own.
  var links = Array.prototype.slice.call(document.querySelectorAll('#gallery a.thumb'));
  if (links.length && window.HTMLDialogElement) {
    var viewer = document.createElement('dialog');
    viewer.className = 'lightbox';
    viewer.setAttribute('aria-label', 'Photo viewer');
    viewer.innerHTML =
      '<button type="button" class="lightbox-close" aria-label="Close">&times;</button>' +
      '<img class="lightbox-image" alt="" />' +
      '<button type="button" class="lightbox-prev" aria-label="Previous photo">&#8249;</button>' +
      '<button type="button" class="lightbox-next" aria-label="Next photo">&#8250;</button>';
    document.body.appendChild(viewer);

    var photo = viewer.querySelector('.lightbox-image');
    var current = 0;

    var show = function (index) {
      current = (index + links.length) % links.length;
      var thumb = links[current].querySelector('img');
      photo.src = links[current].href;
      photo.alt = thumb ? thumb.alt : '';
    };
    var step = function (by) {
      show(current + by);
    };

    links.forEach(function (link, index) {
      link.addEventListener('click', function (event) {
        // Let cmd/ctrl/shift-click still open the photo in a new tab.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        show(index);
        viewer.showModal();
        body.classList.add('lightbox-open');
      });
    });

    viewer.querySelector('.lightbox-close').addEventListener('click', function () {
      viewer.close();
    });
    viewer.querySelector('.lightbox-prev').addEventListener('click', function () {
      step(-1);
    });
    viewer.querySelector('.lightbox-next').addEventListener('click', function () {
      step(1);
    });

    // Clicking the dark area around the photo closes the viewer.
    viewer.addEventListener('click', function (event) {
      if (event.target === viewer) viewer.close();
    });

    viewer.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    });

    // Swipe left or right on touch screens.
    var touchX = null;
    viewer.addEventListener('touchstart', function (event) {
      touchX = event.changedTouches[0].clientX;
    }, { passive: true });
    viewer.addEventListener('touchend', function (event) {
      if (touchX === null) return;
      var dx = event.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    });

    viewer.addEventListener('close', function () {
      body.classList.remove('lightbox-open');
      photo.removeAttribute('src');
    });
  }

  // Order form: choose candles and fill in delivery details, then send the
  // order by WhatsApp, email or text, with the message written for the customer.
  var orderForm = document.getElementById('order-form');
  var sendDialog = document.getElementById('order-send');
  if (orderForm && sendDialog && window.HTMLDialogElement) {
    var PHONE = '447546027259';
    var EMAIL = 'orders@chandlerscandles.com';
    // Prices in pence. A Bumble Bundle is 2 of the same candle: 2 natural
    // (unscented), or 2 of the same scent. Different scents together are full price.
    // Keep in step with the prices and delivery text shown in index.html.
    var PRICES = {
      natural: { one: 1800, pair: 3240 },
      scented: { one: 3000, pair: 5400 },
    };
    var UK_DELIVERY = 500;
    // Inner London boroughs (both the legal and the statistical definition),
    // by ONS code. Delivery there is free, by bike.
    var INNER_LONDON = [
      'E09000001', // City of London
      'E09000007', // Camden
      'E09000011', // Greenwich
      'E09000012', // Hackney
      'E09000013', // Hammersmith and Fulham
      'E09000014', // Haringey
      'E09000019', // Islington
      'E09000020', // Kensington and Chelsea
      'E09000022', // Lambeth
      'E09000023', // Lewisham
      'E09000025', // Newham
      'E09000028', // Southwark
      'E09000030', // Tower Hamlets
      'E09000032', // Wandsworth
      'E09000033', // Westminster
    ];

    var items = Array.prototype.slice.call(orderForm.querySelectorAll('.order-item'));
    var candlesLine = orderForm.querySelector('.order-candles');
    var deliveryLine = orderForm.querySelector('.order-delivery');
    var totalLine = orderForm.querySelector('.order-total');
    var orderButton = orderForm.querySelector('.order-submit');
    var field = function (id) {
      return document.getElementById(id);
    };
    var postcodeInput = field('order-postcode');

    var pounds = function (pence) {
      return '£' + (pence / 100).toFixed(2);
    };
    var quantity = function (item) {
      var n = parseInt(item.querySelector('input').value, 10) || 0;
      return Math.max(0, Math.min(20, n));
    };
    var countrySelect = field('order-country');
    // Any country but the United Kingdom: delivery is quoted for, and the
    // postcode is optional because some countries don't use them.
    var abroad = function () {
      return countrySelect.value !== 'GB';
    };
    // "ec1v0bs" -> "EC1V 0BS"; anything that isn't a UK postcode is returned as typed.
    var tidyPostcode = function (value) {
      var compact = value.toUpperCase().replace(/\s+/g, '');
      if (abroad() || !/^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$/.test(compact)) return value.trim();
      return compact.slice(0, -3) + ' ' + compact.slice(-3);
    };

    // Delivery: worked out from the postcode with postcodes.io (free, public).
    // status: none | checking | inner | uk | notfound | unknown | abroad
    var delivery = { status: 'none', postcode: '' };
    var lookups = {};
    var lookUp = function () {
      if (abroad()) {
        delivery = { status: 'abroad', postcode: '' };
        return Promise.resolve();
      }
      var postcode = tidyPostcode(postcodeInput.value);
      if (!/^[A-Z]{1,2}[0-9][A-Z0-9]? [0-9][A-Z]{2}$/.test(postcode)) {
        delivery = { status: postcode ? 'notfound' : 'none', postcode: postcode };
        return Promise.resolve();
      }
      if (lookups[postcode]) {
        delivery = { status: lookups[postcode], postcode: postcode };
        return Promise.resolve();
      }
      delivery = { status: 'checking', postcode: postcode };
      update();
      return fetch('https://api.postcodes.io/postcodes/' + encodeURIComponent(postcode))
        .then(function (response) {
          if (response.status === 404) return 'notfound';
          if (!response.ok) return 'unknown';
          return response.json().then(function (data) {
            var code = data.result && data.result.codes && data.result.codes.admin_district;
            return INNER_LONDON.indexOf(code) >= 0 ? 'inner' : 'uk';
          });
        })
        .catch(function () {
          return 'unknown';
        })
        .then(function (status) {
          if (status !== 'unknown') lookups[postcode] = status;
          // Ignore a slow answer for a postcode that has since been changed.
          if (tidyPostcode(postcodeInput.value) === postcode && !abroad()) {
            delivery = { status: status, postcode: postcode };
          }
        });
    };

    var summarise = function () {
      var count = 0;
      var candles = 0;
      var full = 0;
      var lines = [];
      // Each candle (each scent) is priced on its own, so only matching pairs get the bundle price.
      items.forEach(function (item) {
        var n = quantity(item);
        if (!n) return;
        var price = PRICES[item.dataset.kind];
        count += n;
        candles += Math.floor(n / 2) * price.pair + (n % 2) * price.one;
        full += n * price.one;
        lines.push(n + ' × ' + item.dataset.name);
      });
      var deliveryCost = { inner: 0, uk: UK_DELIVERY }[delivery.status];
      var deliveryText = {
        none: 'Enter your postcode to work out delivery',
        checking: 'Checking your postcode…',
        inner: 'Free (Inner London, by bike 🚲)',
        uk: pounds(UK_DELIVERY) + ' (UK, Royal Mail)',
        notfound: "Postcode not found: please check it",
        unknown: "I'll confirm the cost",
        abroad: "I'll send you a quote",
      }[delivery.status];
      return {
        lines: lines,
        count: count,
        candles: candles,
        saving: full - candles,
        deliveryCost: deliveryCost,
        deliveryText: deliveryText,
        total: deliveryCost === undefined ? null : candles + deliveryCost,
      };
    };

    var update = function () {
      var order = summarise();
      orderButton.disabled = order.count === 0;
      if (!order.count) {
        candlesLine.textContent = '';
        deliveryLine.textContent = '';
        totalLine.textContent = 'Choose at least one candle.';
        return;
      }
      candlesLine.textContent =
        'Candles: ' + pounds(order.candles) +
        (order.saving ? ' (you save ' + pounds(order.saving) + ' with the Bumble Bundle 🐝)' : '');
      deliveryLine.textContent = 'Delivery: ' + order.deliveryText;
      totalLine.textContent =
        order.total === null ? 'Total: ' + pounds(order.candles) + ' + delivery' : 'Total: ' + pounds(order.total);
    };

    items.forEach(function (item) {
      var input = item.querySelector('input');
      item.querySelector('.qty-down').addEventListener('click', function () {
        input.value = Math.max(0, quantity(item) - 1);
        update();
      });
      item.querySelector('.qty-up').addEventListener('click', function () {
        input.value = Math.min(20, quantity(item) + 1);
        update();
      });
      input.addEventListener('input', update);
      input.addEventListener('change', function () {
        input.value = quantity(item);
        update();
      });
    });

    // Postcode: look it up shortly after typing stops, and tidy it on leaving the box.
    var timer = null;
    postcodeInput.addEventListener('input', function () {
      postcodeInput.setCustomValidity('');
      clearTimeout(timer);
      timer = setTimeout(function () {
        lookUp().then(update);
      }, 500);
    });
    postcodeInput.addEventListener('change', function () {
      postcodeInput.value = tidyPostcode(postcodeInput.value);
    });

    // Country: the UK needs a postcode (it sets the delivery price); elsewhere
    // the postcode is optional and a state or region box appears.
    var giftWrap = field('order-gift-wrap');
    var showGiftMessage = function () {
      field('order-gift-message-field').hidden = !giftWrap.checked;
    };
    giftWrap.addEventListener('change', showGiftMessage);
    showGiftMessage();

    var setCountry = function () {
      var outside = abroad();
      postcodeInput.required = !outside;
      postcodeInput.setCustomValidity('');
      postcodeInput.autocapitalize = outside ? 'off' : 'characters';
      orderForm.querySelector('label[for="order-postcode"]').innerHTML = outside
        ? 'Postcode or ZIP code <small>(if any)</small>'
        : 'Postcode';
      field('order-region-field').hidden = !outside;
      lookUp().then(update);
    };
    countrySelect.addEventListener('change', setCountry);

    var value = function (id) {
      return field(id).value.trim();
    };
    var customer = function () {
      return {
        name: (value('order-first-name') + ' ' + value('order-last-name')).trim(),
        // Address lines, one per line in the message; blank ones are left out.
        lines: [value('order-line1'), value('order-line2'), value('order-town')]
          .concat(abroad() ? [value('order-region')] : [])
          .filter(Boolean),
        postcode: tidyPostcode(postcodeInput.value),
        country: abroad() ? countrySelect.options[countrySelect.selectedIndex].text : '',
      };
    };
    // Email subject, e.g. "Candle order – 8 Dec 2026 – Sam Smith – EC1V 0BS"
    // (with the country added for orders from outside the UK).
    var subject = function () {
      var who = customer();
      var date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      return ['Candle order', date, who.name, who.postcode, who.country].filter(Boolean).join(' – ');
    };
    var message = function () {
      var order = summarise();
      var who = customer();
      var text = ["Hi Chandler, I'd like to order:"];
      order.lines.forEach(function (line) {
        text.push('• ' + line);
      });
      text.push(
        'Candles: ' + pounds(order.candles) +
          (order.saving ? ' (Bumble Bundle saving ' + pounds(order.saving) + ')' : '')
      );
      text.push(
        'Delivery: ' +
          {
            inner: 'free (Inner London)',
            uk: pounds(UK_DELIVERY) + ' (UK, Royal Mail)',
            unknown: 'please confirm the cost',
            abroad: 'please send me a quote',
          }[delivery.status]
      );
      if (order.total !== null) text.push('Total: ' + pounds(order.total));
      if (giftWrap.checked) {
        var note = value('order-gift-message');
        text.push('');
        text.push('Gift wrap: yes, please');
        if (note) text.push('Message for the tag: "' + note + '"');
      }
      text.push('');
      text.push('Deliver to:');
      text.push(who.name);
      who.lines.forEach(function (line) {
        text.push(line);
      });
      if (who.postcode) text.push(who.postcode);
      if (who.country) text.push(who.country);
      text.push('');
      text.push('Thank you!');
      return text.join('\n');
    };

    orderForm.addEventListener('submit', function (event) {
      event.preventDefault();
      clearTimeout(timer);
      lookUp().then(function () {
        update();
        if (orderButton.disabled) return;
        if (delivery.status === 'notfound') {
          postcodeInput.setCustomValidity("We couldn't find this postcode. Please check it.");
          postcodeInput.reportValidity();
          return;
        }
        var text = message();
        var encoded = encodeURIComponent(text);
        sendDialog.querySelector('.order-message').textContent = text;
        sendDialog.querySelector('[data-via="whatsapp"]').href = 'https://wa.me/' + PHONE + '?text=' + encoded;
        sendDialog.querySelector('[data-via="email"]').href =
          'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject()) +
          '&body=' + encoded.replace(/%0A/g, '%0D%0A');
        sendDialog.querySelector('[data-via="sms"]').href = 'sms:+' + PHONE + '?&body=' + encoded;
        sendDialog.showModal();
      });
    });

    sendDialog.querySelector('.order-cancel').addEventListener('click', function () {
      sendDialog.close();
    });
    // Clicking outside the box closes it.
    sendDialog.addEventListener('click', function (event) {
      var box = sendDialog.getBoundingClientRect();
      var outside =
        event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === sendDialog && outside) sendDialog.close();
    });

    // The browser may restore a different country when the page is reopened.
    if (abroad()) setCountry();
    update();
  }

  // Copyright year.
  document.querySelectorAll('.year').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
