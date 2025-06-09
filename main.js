const action_mask_disconnect = 1 << 0;
const action_mask_connect = 1 << 1;
const action_mask_update_position = 1 << 2;
const action_mask_update_information = 1 << 3;
const action_mask_create_object = 1 << 4;
const action_mask_delete_object = 1 << 5;

const remove_player_representation = (thought) => (thought.application_state.players[thought.player_id]?.element.remove(), delete thought.application_state.players[thought.player_id], thought);

const create_player_representation = (thought) => (
    (thought.application_state.players[thought.player_id] = { element: thought.application_state.dom_elements.game_container.appendChild(Object.assign(document.createElement('div'), { id: `player-${thought.player_id}`, className: 'player_representation' })) }),
    (thought.application_state.players[thought.player_id].avatar = thought.application_state.players[thought.player_id].element.appendChild(Object.assign(document.createElement('img'), { className: 'player_avatar' }))),
    (thought.application_state.players[thought.player_id].name_element = thought.application_state.players[thought.player_id].element.appendChild(Object.assign(document.createElement('div'), { className: 'player_name' }))),
    thought
);

const update_player_position = (thought) => ((typeof thought.player_data?.x === 'number' && typeof thought.player_data?.y === 'number') && Object.assign(thought.application_state.players[thought.player_id].element.style, { left: `${thought.player_data.x}px`, top: `${thought.player_data.y}px` }), thought);

const update_player_information = (thought) => (thought.application_state.room.peers[thought.player_id] && (Object.assign(thought.application_state.players[thought.player_id].avatar, { src: thought.application_state.room.peers[thought.player_id].avatarUrl }), Object.assign(thought.application_state.players[thought.player_id].name_element, { textContent: thought.application_state.room.peers[thought.player_id].username })), thought);

const handle_player_element = (thought) => (
    (thought.action_mask & action_mask_disconnect) ? remove_player_representation(thought) :
    (thought.action_mask & action_mask_connect) ? (create_player_representation(thought), update_player_position(thought), update_player_information(thought)) :
    (thought.player_data && (update_player_position(thought), update_player_information(thought))),
    thought
);

const process_presence_update = (thought) => (
    new Set([...Object.keys(thought.presence), ...Object.keys(thought.application_state.players)]).forEach(player_id => 
        handle_player_element({
            ...thought,
            player_id: player_id,
            player_data: thought.presence[player_id],
            action_mask: !thought.presence[player_id] ? action_mask_disconnect : !thought.application_state.players[player_id] ? action_mask_connect : (action_mask_update_position | action_mask_update_information)
        })
    ),
    thought
);

const remove_world_object_representation = (thought) => (thought.application_state.world_objects[thought.object_id]?.element.remove(), delete thought.application_state.world_objects[thought.object_id], thought);

const create_world_object_representation = (thought) => (
    (thought.application_state.world_objects[thought.object_id] = { element: thought.application_state.dom_elements.game_container.appendChild(Object.assign(document.createElement('div'), { id: `object-${thought.object_id}`, className: 'world_object' })) }),
    (thought.object_data.image_url ? (thought.application_state.world_objects[thought.object_id].element.innerHTML = `<img src="${thought.object_data.image_url}">`) : (thought.application_state.world_objects[thought.object_id].element.textContent = thought.object_data.emoji)),
    (Object.assign(thought.application_state.world_objects[thought.object_id].element.style, { left: `${thought.object_data.x}px`, top: `${thought.object_data.y}px` })),
    (thought.application_state.world_objects[thought.object_id].element.title = `${thought.object_data.name} - "${thought.object_data.description || ''}"`),
    thought
);

const handle_world_object_element = (thought) => (
    (thought.action_mask & action_mask_delete_object) ? remove_world_object_representation(thought) :
    (thought.action_mask & action_mask_create_object) ? create_world_object_representation(thought) :
    thought
);

const process_room_state_update = (thought) => (
    (thought.room_state?.world_objects) && new Set([...Object.keys(thought.room_state.world_objects), ...Object.keys(thought.application_state.world_objects)]).forEach(object_id =>
        handle_world_object_element({
            ...thought,
            object_id: object_id,
            object_data: thought.room_state.world_objects[object_id],
            action_mask: !thought.room_state.world_objects[object_id] ? action_mask_delete_object : !thought.application_state.world_objects[object_id] ? action_mask_create_object : 0
        })
    ),
    thought
);

const get_random_words = (thought) => new Promise((resolve, reject) => fetch('/words.json').then(res => res.json()).then(words => resolve({ ...thought, random_words: Array.from({ length: 15 }, () => words[Math.floor(Math.random() * words.length)]) })).catch(reject));

const generate_genesis_prompt = (thought) => ({ ...thought, llm_prompt: `You are a creative entity that populates a digital world. Based on these words: ${thought.random_words.join(', ')}, you will generate between 5 and 10 objects to place in the world. For each object, you must provide a unique id (string, snake_case), a name, an emoji representation, a short poetic description, a detailed image generation prompt for a transparent background image, and a position (x, y coordinates). The world is ${window.innerWidth}px wide and ${window.innerHeight}px high. Place objects within the bounds [0, ${window.innerWidth}] and [0, ${window.innerHeight}]. Respond with a JSON object with a single key "world_objects", which is an object where keys are the unique ids and values are the object details. Example format: { "world_objects": { "shining_star": { "name": "Shining Star", "emoji": "🌟", "description": "A fallen tear of the night sky.", "image_prompt": "A single, brilliant star hanging in the velvety darkness of space, its light piercing the void. Photorealistic, dramatic lighting, epic.", "x": 500, "y": 200 } } }. Respond only with the JSON.` });

const invoke_llm_for_genesis = (thought) => new Promise((resolve, reject) => websim.chat.completions.create({ messages: [{ role: 'system', content: thought.llm_prompt }, {role: 'user', content: 'Generate the world objects.'}], json: true }).then(completion => resolve({ ...thought, llm_response: JSON.parse(completion.content) })).catch(reject));

const generate_object_images = (thought) => new Promise((resolve) => Promise.all(Object.values(thought.llm_response.world_objects).map(obj => websim.imageGen({ prompt: obj.image_prompt, transparent: true }).then(res => (obj.image_url = res.url)))).then(() => resolve(thought)).catch(err => (console.error("Image generation failed:", err), resolve(thought))));

const update_room_with_genesis_objects = (thought) => (thought.application_state.room.updateRoomState(thought.llm_response), thought);

const perform_genesis_if_needed = (thought) => new Promise((resolve) => !thought.application_state.room.roomState?.world_objects ? Promise.resolve(thought).then(get_random_words).then(generate_genesis_prompt).then(invoke_llm_for_genesis).then(generate_object_images).then(update_room_with_genesis_objects).then(resolve).catch(err => (console.error("Genesis failed:", err), resolve(thought))) : resolve(thought));

const bind_user_input_listener = (thought) => (document.addEventListener('mousemove', (mouse_event) => thought.application_state.room.updatePresence({ x: mouse_event.clientX, y: mouse_event.clientY })), thought);

const subscribe_to_room_events = (thought) => (
    thought.application_state.room.subscribePresence((current_presence) => process_presence_update({ ...thought, presence: current_presence })),
    thought.application_state.room.subscribeRoomState((current_room_state) => process_room_state_update({ ...thought, room_state: current_room_state })),
    process_presence_update({ ...thought, presence: thought.application_state.room.presence }),
    process_room_state_update({ ...thought, room_state: thought.application_state.room.roomState }),
    thought
);

const initialize_room_connection = (thought) => new Promise((resolve, reject) => thought.application_state.room.initialize().then(() => resolve(thought)).catch(reject));

const cache_dom_elements = (thought) => (thought.application_state.dom_elements.game_container = document.getElementById('game_container'), thought);

const initialize_application = () => Promise.resolve({ application_state: { room: new WebsimSocket(), dom_elements: {}, players: {}, world_objects: {} } })
    .then(cache_dom_elements)
    .then(initialize_room_connection)
    .then(perform_genesis_if_needed)
    .then(subscribe_to_room_events)
    .then(bind_user_input_listener)
    .catch(console.error);

window.addEventListener('DOMContentLoaded', initialize_application);