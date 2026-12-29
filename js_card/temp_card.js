class TemperatureAPI{

    constructor(api_host) {
        this.api_host = api_host;
    }

    get_full_info(){
        var theUrl = new URL('/full', this.api_host);
        var xmlHttp = new XMLHttpRequest();
        xmlHttp.open( "GET", theUrl, false ); // false for synchronous request
        xmlHttp.send( null );
        return JSON.parse(xmlHttp.responseText)
    }

    get_rooms(){
        let data = this.get_full_info();
        let keys = [];
        for (let key in data){
            keys.push(key)
        }
        return keys;
    }

    get_room_info(room){
        var theUrl = new URL('/', this.api_host);
        theUrl.searchParams.set('room', room);
        var xmlHttp = new XMLHttpRequest();
        xmlHttp.open( "GET", theUrl, false ); // false for synchronous request
        xmlHttp.send( null );
        return JSON.parse(xmlHttp.responseText)
    }

    update_room_info(room, data){
        var theUrl = new URL('/',this.api_host)
        theUrl.searchParams.set('room', room);
        var xmlHttp = new XMLHttpRequest();
        xmlHttp.open( "POST", theUrl, false ); // false for synchronous request
        xmlHttp.setRequestHeader("Content-Type", "application/json;charset=UTF-8")
        xmlHttp.send( JSON.stringify(data) );
        if (xmlHttp.status < 200 || xmlHttp.status >= 300) {
            throw new Error("HTTP " + xmlHttp.status);
        }
        return JSON.parse(xmlHttp.responseText)
    }
}

function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
}

function labelledInput(caption, input) {
    const label = element('label', caption);
    label.append(input);
    return label;
}

function temperatureControl(value, caption, onChange) {
    const control = element('div');
    control.className = 'temperature-control';
    const slider = element('input');
    slider.type = 'range';
    slider.min = '15';
    slider.max = '35';
    slider.step = '0.5';
    slider.value = value;
    slider.setAttribute('aria-label', caption);
    const output = element('output');

    function stepButton(symbol, description, step) {
        const button = element('button', symbol);
        button.type = 'button';
        button.setAttribute('aria-label', description + ' — ' + caption);
        button.addEventListener('click', () => {
            if (value < Number(slider.min)) slider.value = slider.min;
            else if (value > Number(slider.max)) slider.value = slider.max;
            else if (step > 0) slider.stepUp();
            else slider.stepDown();
            slider.dispatchEvent(new Event('input', { bubbles: true }));
        });
        return button;
    }

    const minus = stepButton('−', 'Уменьшить температуру', -1);
    const plus = stepButton('+', 'Увеличить температуру', 1);
    function display(number) {
        output.value = number.toLocaleString('ru-RU') + ' °C';
        minus.disabled = number <= Number(slider.min);
        plus.disabled = number >= Number(slider.max);
    }
    slider.addEventListener('input', () => {
        value = slider.valueAsNumber;
        display(value);
        onChange(value);
    });
    display(Number(value));
    control.append(minus, slider, plus, output);
    return control;
}

function scheduleSection(title, schedule) {
    const section = element('fieldset');
    section.append(element('legend', title));
    const periods = ['Утро', 'День', 'Вечер', 'Ночь'];
    periods.forEach((period, index) => {
        const row = element('div');
        row.className = 'period';
        const time = element('input');
        time.type = 'time';
        time.step = 'any';
        time.value = schedule.time[index];
        // Keep older free-form values editable until the user replaces them.
        if (!time.value && schedule.time[index]) {
            time.type = 'text';
            time.value = schedule.time[index];
        }
        time.required = true;
        time.addEventListener('input', () => { schedule.time[index] = time.value; });
        row.append(labelledInput(period, time), temperatureControl(
            schedule.temperature[index], title + ', ' + period,
            value => { schedule.temperature[index] = value; }
        ));
        section.append(row);
    });
    return section;
}

const cardStyle = `
    form { padding: 0 16px 16px; display: grid; gap: 16px; }
    .fields, .schedule { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); }
    fieldset { margin: 0; min-width: 0; padding: 12px; border: 1px solid var(--divider-color, #ccc); border-radius: 12px; }
    legend { padding: 0 6px; font-weight: 600; }
    label { display: grid; gap: 4px; }
    input, select, button { font: inherit; color: inherit; }
    input:not([type=range]), select, button { box-sizing: border-box; min-width: 0; min-height: 36px; border: 1px solid var(--divider-color, #bbb); border-radius: 8px; padding: 4px 8px; background: var(--card-background-color, white); }
    button { cursor: pointer; }
    button:disabled { opacity: .45; cursor: default; }
    .period + .period { border-top: 1px solid var(--divider-color, #ddd); margin-top: 10px; padding-top: 10px; }
    .period label { display: flex; align-items: center; justify-content: space-between; }
    .temperature-control { display: grid; grid-template-columns: 36px minmax(0, 1fr) 36px auto; align-items: center; gap: 6px; margin-top: 6px; }
    input[type=range] { width: 100%; margin: 0; accent-color: var(--primary-color); }
    output { min-width: 6ch; text-align: end; font-variant-numeric: tabular-nums; }
    .actions { display: flex; gap: 12px; align-items: center; }
    button[type=submit] { background: var(--primary-color, #036b94); color: var(--text-primary-color, white); padding: 6px 16px; }
`;

class TemperatureCard extends HTMLElement {
    setConfig(config) {
        if (!config.config) throw new Error('Укажите настройки карточки');
        this.config = config;
    }

    set hass(hass) {
        if (this.shadowRoot) return;
        this.api = new TemperatureAPI(this.config.config.api_host);
        const card = element('ha-card');
        card.header = 'Настройки расписания температуры';
        const form = element('form');
        const rooms = element('select');
        for (const room of this.api.get_rooms()) rooms.add(new Option(room, room));
        const name = element('input');
        name.addEventListener('input', () => { this.room.name = name.value; });
        const fields = element('div');
        fields.className = 'fields';
        fields.append(labelledInput('Помещение', rooms), labelledInput('Название комнаты', name));
        const schedule = element('div');
        schedule.className = 'schedule';
        const departure = element('fieldset');
        const actions = element('div');
        actions.className = 'actions';
        const save = element('button', 'Сохранить');
        save.type = 'submit';
        const status = element('span');
        status.setAttribute('role', 'status');
        actions.append(save, status);
        const loadRoom = () => {
            status.textContent = '';
            this.room = this.api.get_room_info(rooms.value);
            name.value = this.room.name;
            schedule.replaceChildren(scheduleSection('Рабочие дни', this.room.working_days),
                scheduleSection('Выходные дни', this.room.sunday));
            departure.replaceChildren(element('legend', 'Отъезд'));
            const temperature = element('input');
            temperature.type = 'number';
            temperature.step = 'any';
            temperature.required = true;
            temperature.value = this.room.departure.temperature;
            temperature.addEventListener('input', () => {
                this.room.departure.temperature = temperature.valueAsNumber;
            });
            const dates = element('div');
            dates.className = 'fields';
            const start = element('input');
            const end = element('input');
            start.type = end.type = 'date';
            start.value = this.room.departure.start_date || '';
            end.value = this.room.departure.end_date || '';
            const updateDates = () => {
                start.max = end.value;
                end.min = start.value;
                this.room.departure.start_date = start.value || null;
                this.room.departure.end_date = end.value || null;
            };
            updateDates();
            dates.addEventListener('input', updateDates);
            dates.append(labelledInput('Дата выезда', start), labelledInput('Дата возвращения', end));
            departure.append(labelledInput('Температура при отъезде, °C', temperature), dates);
        };
        rooms.addEventListener('change', loadRoom);
        form.addEventListener('input', () => { status.textContent = ''; });
        form.addEventListener('submit', event => {
            event.preventDefault();
            try {
                const saved = this.api.update_room_info(rooms.value, this.room);
                for (const key of ['start_date', 'end_date']) {
                    if (this.room.departure[key] && saved.departure[key] !== this.room.departure[key]) {
                        throw new Error('обновите Temperature store для сохранения дат');
                    }
                }
                status.textContent = 'Сохранено';
            } catch (error) {
                status.textContent = 'Ошибка сохранения: ' + error.message;
            }
        });
        if (rooms.options.length) {
            loadRoom();
            form.append(fields, schedule, departure, actions);
        } else {
            form.append(element('p', 'Нет помещений для настройки'));
        }
        card.append(form);
        this.attachShadow({ mode: 'open' }).append(element('style', cardStyle), card);
    }

    getCardSize() {
        return 12;
    }
}

customElements.define('lovelace-temperature-card', TemperatureCard);
