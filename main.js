const action_mask_disconnect = 1 << 0;
const action_mask_connect = 1 << 1;
const action_mask_update_position = 1 << 2;
const action_mask_update_information = 1 << 3;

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
    (update_player_position(thought), update_player_information(thought)),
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

const bind_user_input_listener = (thought) => (document.addEventListener('mousemove', (mouse_event) => thought.application_state.room.updatePresence({ x: mouse_event.clientX, y: mouse_event.clientY })), thought);

const subscribe_to_room_events = (thought) => (thought.application_state.room.subscribePresence((current_presence) => process_presence_update({ ...thought, presence: current_presence })), thought);

const initialize_room_connection = (thought) => new Promise((resolve, reject) => thought.application_state.room.initialize().then(() => resolve(thought)).catch(reject));

const cache_dom_elements = (thought) => (thought.application_state.dom_elements.game_container = document.getElementById('game_container'), thought);

const initialize_application = () => Promise.resolve({ application_state: { room: new WebsimSocket(), dom_elements: {}, players: {} } })
    .then(cache_dom_elements)
    .then(initialize_room_connection)
    .then(subscribe_to_room_events)
    .then(bind_user_input_listener)
    .catch(console.error);

window.addEventListener('DOMContentLoaded', initialize_application);